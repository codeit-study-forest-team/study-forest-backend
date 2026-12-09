import NotFoundException from '../exceptions/NotFoundException.js';
import { addDays, toKstDate } from '../utils/kstDate.js';
import { prisma } from '../utils/prisma.js';

const dateKey = (date) => date.toISOString().slice(0, 10);
const kstMidnight = (date) => new Date(`${dateKey(date)}T00:00:00+09:00`);
const monthStart = (date, offset = 0) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
const isActive = (habit, date) =>
  habit.activeFrom <= date && (!habit.inactiveFrom || habit.inactiveFrom > date);
const percentage = (completed, scheduled) =>
  scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);

function habitTotals(habits, dates, today) {
  let completed = 0;
  let scheduled = 0;
  for (const date of dates) {
    if (date > today) continue;
    for (const habit of habits) {
      if (!isActive(habit, date)) continue;
      scheduled++;
      if (habit.checkedDates.has(dateKey(date))) completed++;
    }
  }
  return { completed, scheduled, rate: percentage(completed, scheduled) };
}

function periodDates(start, endExclusive) {
  const dates = [];
  for (let date = start; date < endExclusive; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function habitStreak(habits, end, today) {
  const isComplete = (date) => {
    const active = habits.filter((habit) => isActive(habit, date));
    return active.length > 0 && active.every((habit) => habit.checkedDates.has(dateKey(date)));
  };

  let date = end < today ? end : today;
  if (date.getTime() === today.getTime() && !isComplete(date)) date = addDays(date, -1);
  let streak = 0;
  while (isComplete(date)) {
    streak++;
    date = addDays(date, -1);
  }
  return streak;
}

export async function getStudyStats(studyId, selectedDate, today) {
  const start = addDays(selectedDate, -((selectedDate.getUTCDay() + 6) % 7));
  const endExclusive = addDays(start, 7);
  const end = addDays(start, 6);
  const month = monthStart(selectedDate);
  const previousMonth = monthStart(selectedDate, -1);
  const nextMonth = monthStart(selectedDate, 1);

  return prisma.$transaction(
    async (tx) => {
      const study = await tx.study.findUnique({
        where: { id: studyId },
        select: { id: true, name: true, points: true },
      });
      if (!study) throw new NotFoundException('스터디를 찾을 수 없습니다.');

      const [sessions, laterPoints, storedHabits] = await Promise.all([
        tx.focusSession.findMany({
          where: {
            studyId,
            completedAt: { gte: kstMidnight(start), lt: kstMidnight(endExclusive) },
          },
          select: { completedAt: true, plannedSeconds: true, earnedPoints: true },
        }),
        tx.focusSession.aggregate({
          where: { studyId, completedAt: { gte: kstMidnight(endExclusive) } },
          _sum: { earnedPoints: true },
        }),
        tx.habit.findMany({
          where: { studyId, activeFrom: { lte: today } },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            name: true,
            activeFrom: true,
            inactiveFrom: true,
            checks: { where: { checkedOn: { lte: today } }, select: { checkedOn: true } },
          },
        }),
      ]);

      const habits = storedHabits.map(({ checks, ...habit }) => ({
        ...habit,
        checkedDates: new Set(checks.map(({ checkedOn }) => dateKey(checkedOn))),
      }));
      const dates = periodDates(start, endExclusive);
      const focusByDate = new Map(
        dates.map((date) => [dateKey(date), { focusSeconds: 0, focusCount: 0, earnedPoints: 0 }]),
      );
      for (const session of sessions) {
        const day = focusByDate.get(dateKey(toKstDate(session.completedAt)));
        day.focusSeconds += session.plannedSeconds;
        day.focusCount++;
        day.earnedPoints += session.earnedPoints;
      }

      const earnedPoints = sessions.reduce((sum, session) => sum + session.earnedPoints, 0);
      const startingPoints = study.points - (laterPoints._sum.earnedPoints ?? 0) - earnedPoints;
      let cumulativePoints = startingPoints;
      const days = dates.map((date) => {
        const day = focusByDate.get(dateKey(date));
        cumulativePoints += day.earnedPoints;
        return {
          date: dateKey(date),
          ...day,
          cumulativePoints,
          habits: habitTotals(habits, [date], today),
        };
      });

      return {
        study: { id: study.id, name: study.name },
        week: { startDate: dateKey(start), endDate: dateKey(end) },
        summary: {
          totalPoints: cumulativePoints,
          earnedPoints,
          focusSeconds: days.reduce((total, day) => total + day.focusSeconds, 0),
          focusCount: sessions.length,
          habits: habitTotals(habits, dates, today),
          streak: habitStreak(habits, end, today),
        },
        days,
        points: { startingPoints, endingPoints: cumulativePoints },
        monthlyHabits: {
          month: dateKey(month).slice(0, 7),
          ...habitTotals(habits, periodDates(month, nextMonth), today),
          previousRate: habitTotals(habits, periodDates(previousMonth, month), today).rate,
        },
        habits: habits
          .map((habit) => ({
            id: habit.id,
            name: habit.name,
            activeFrom: dateKey(habit.activeFrom),
            inactiveFrom: habit.inactiveFrom ? dateKey(habit.inactiveFrom) : null,
            ...habitTotals([habit], dates, today),
          }))
          .filter((habit) => habit.scheduled > 0),
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}
