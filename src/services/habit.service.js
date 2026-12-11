import NotFoundException from '../exceptions/NotFoundException.js';
import { prisma } from '../utils/prisma.js';
import { addDays, toKstDate } from '../utils/kstDate.js';

const HABIT_SELECT = {
  id: true,
  studyId: true,
  name: true,
  activeFrom: true,
  inactiveFrom: true,
};

function selectForDate(date) {
  return {
    ...HABIT_SELECT,
    checks: { where: { checkedOn: date }, select: { habitId: true } },
  };
}

// @db.Date 값은 시각 없이 YYYY-MM-DD로 응답한다.
function toHabitResponse({ checks = [], ...habit }) {
  return {
    ...habit,
    activeFrom: habit.activeFrom.toISOString().slice(0, 10),
    inactiveFrom: habit.inactiveFrom?.toISOString().slice(0, 10) ?? null,
    checked: checks.length > 0,
  };
}

function activeOn(date) {
  return {
    activeFrom: { lte: date },
    OR: [{ inactiveFrom: null }, { inactiveFrom: { gt: date } }],
  };
}

async function requireStudy(db, studyId) {
  const study = await db.study.findUnique({ where: { id: studyId }, select: { id: true } });
  if (!study) throw new NotFoundException('스터디를 찾을 수 없습니다.');
}

async function requireActiveHabit(db, studyId, habitId, date) {
  const habit = await db.habit.findFirst({
    where: { id: habitId, studyId, ...activeOn(date) },
    select: HABIT_SELECT,
  });
  if (!habit) throw new NotFoundException('오늘 사용할 수 있는 습관을 찾을 수 없습니다.');
  return habit;
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

// 포인트는 별도 원장 없이 완료 상태와 함께 움직인다. 체크를 해제하면 해당 보너스도 회수한다.
async function getHabitCompletion(db, studyId, today) {
  const monday = addDays(today, -((today.getUTCDay() + 6) % 7));
  const sunday = addDays(monday, 6);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const habits = await db.habit.findMany({
    where: {
      studyId,
      activeFrom: { lte: sunday },
      OR: [{ inactiveFrom: null }, { inactiveFrom: { gt: monday } }],
    },
    select: {
      activeFrom: true,
      inactiveFrom: true,
      checks: {
        where: { checkedOn: { gte: monday, lte: sunday } },
        select: { checkedOn: true },
      },
    },
  });

  const completedOn = (date) => {
    const key = dateKey(date);
    const activeHabits = habits.filter(
      (habit) => habit.activeFrom <= date && (!habit.inactiveFrom || habit.inactiveFrom > date),
    );
    return activeHabits.length > 0 && activeHabits.every((habit) =>
      habit.checks.some(({ checkedOn }) => dateKey(checkedOn) === key),
    );
  };

  return {
    daily: completedOn(today),
    weekly: today.getUTCDay() === 0 && dates.every(completedOn),
  };
}

async function syncHabitPoints(tx, studyId, today, before, after, allowAward) {
  let delta = 0;
  if (allowAward && !before.daily && after.daily) delta += 5;
  if (before.daily && !after.daily) delta -= 5;
  if (today.getUTCDay() === 0) {
    if (allowAward && !before.weekly && after.weekly) delta += 20;
    if (before.weekly && !after.weekly) delta -= 20;
  }
  if (delta < 0) {
    const [study, focusPoints] = await Promise.all([
      tx.study.findUnique({ where: { id: studyId }, select: { points: true } }),
      tx.focusSession.aggregate({ where: { studyId }, _sum: { earnedPoints: true } }),
    ]);
    // 기존 집중 포인트는 습관 보너스 회수에 사용하지 않는다.
    const availableHabitPoints = Math.max(0, study.points - (focusPoints._sum.earnedPoints ?? 0));
    delta = Math.max(delta, -availableHabitPoints);
  }
  if (delta !== 0) {
    await tx.study.update({ where: { id: studyId }, data: { points: { increment: delta } } });
  }
}

// 숨김·체크 등이 동시에 요청되어도 활성 상태 확인과 변경이 함께 처리되도록 한다.
// Serializable 트랜잭션 충돌(P2034)은 최신 상태를 읽어 최대 세 번 시도한다.
async function mutateHabit(studyId, operation, today = toKstDate(), allowAward = false) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await requireStudy(tx, studyId);
        const before = await getHabitCompletion(tx, studyId, today);
        const result = await operation(tx);
        const after = await getHabitCompletion(tx, studyId, today);
        await syncHabitPoints(tx, studyId, today, before, after, allowAward);
        return result;
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error.code !== 'P2034' || attempt === 2) throw error;
    }
  }
}

export async function getHabits(studyId) {
  const today = toKstDate();
  return prisma.$transaction(async (tx) => {
    await requireStudy(tx, studyId);
    const habits = await tx.habit.findMany({
      where: { studyId, ...activeOn(today) },
      select: selectForDate(today),
      orderBy: { id: 'asc' },
    });
    return { date: today.toISOString().slice(0, 10), habits: habits.map(toHabitResponse) };
  }, { isolationLevel: 'RepeatableRead' });
}

export async function createHabit(studyId, name) {
  const today = toKstDate();
  return mutateHabit(studyId, async (tx) => {
    const habit = await tx.habit.create({
      data: { studyId, name, activeFrom: today },
      select: HABIT_SELECT,
    });
    return toHabitResponse(habit);
  }, today);
}

export async function updateHabit(studyId, habitId, name) {
  const today = toKstDate();
  return mutateHabit(studyId, async (tx) => {
    await requireActiveHabit(tx, studyId, habitId, today);
    const habit = await tx.habit.update({
      where: { id: habitId },
      data: { name },
      select: selectForDate(today),
    });
    return toHabitResponse(habit);
  }, today);
}

export async function hideHabit(studyId, habitId) {
  const today = toKstDate();
  return mutateHabit(studyId, async (tx) => {
    const habit = await tx.habit.findFirst({
      where: { id: habitId, studyId },
      select: HABIT_SELECT,
    });
    if (!habit) throw new NotFoundException('습관을 찾을 수 없습니다.');
    // 반복 요청으로 기존 숨김 날짜나 체크 기록이 바뀌지 않는다.
    if (habit.inactiveFrom && habit.inactiveFrom <= today) return;
    await tx.habit.update({ where: { id: habitId }, data: { inactiveFrom: today } });
  }, today);
}

export async function checkHabit(studyId, habitId) {
  const today = toKstDate();
  return mutateHabit(studyId, async (tx) => {
    await requireActiveHabit(tx, studyId, habitId, today);
    await tx.habitCheck.createMany({
      data: [{ habitId, checkedOn: today }],
      skipDuplicates: true,
    });
    return { habitId, date: today.toISOString().slice(0, 10), checked: true };
  }, today, true);
}

export async function uncheckHabit(studyId, habitId) {
  const today = toKstDate();
  return mutateHabit(studyId, async (tx) => {
    await requireActiveHabit(tx, studyId, habitId, today);
    await tx.habitCheck.deleteMany({ where: { habitId, checkedOn: today } });
    return { habitId, date: today.toISOString().slice(0, 10), checked: false };
  }, today);
}
