// 개발용 더미 데이터. 실행: npx prisma db seed
// 주의: 기존 데이터를 모두 지우고 다시 넣는다. 모든 데모 스터디 비밀번호는 ForestDemo2026!
import bcrypt from 'bcrypt';
import { prisma } from '../src/utils/prisma.js';
import { toKstDate, addDays } from '../src/utils/kstDate.js';
import { calcFocusPoints } from '../src/utils/focusPoints.js';

if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('production DB에서는 seed를 막아두었습니다. 정말 필요하면 --force를 붙이세요.');
  process.exit(1);
}

const DEMO_PASSWORD = 'ForestDemo2026!';
const STUDY_COUNT = 20; // 6개씩 보면 4페이지
const RECENT_DAYS = 21; // 통계 화면용: 습관 체크·집중 기록은 seed 실행일 기준 최근 3주에 넣는다
const EMOJI_COUNT = 100;
const FILLED = STUDY_COUNT - 1; // 가장 최신 스터디 1개는 빈 화면 예시 (습관·집중·이모지 없음)
const HOUR_MS = 60 * 60 * 1000;

// 실행할 때마다 같은 데이터가 나오도록 고정 시드 난수 (mulberry32)
let seed = 20261201;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const pickSome = (arr, n) => [...arr].sort(() => rand() - 0.5).slice(0, n);

const TOPICS = [
  { name: 'React 뽀개기', desc: '컴포넌트부터 훅까지, 매일 한 챕터씩 정리해요.' },
  { name: '토익 900 도전', desc: '매일 LC 1세트, RC 1세트! 3개월 안에 목표 점수 달성하기.' },
  { name: '알고리즘 1일 1문제', desc: '백준·프로그래머스 하루 한 문제 풀고 풀이 공유해요.' },
  { name: '한 달 한 권 독서', desc: '읽은 만큼 기록하고 한 줄 감상을 남겨요.' },
  { name: '정보처리기사 필기', desc: '기출 위주로 과목별 회독! 시험 전까지 같이 달려요.' },
  { name: '영어 회화 루틴', desc: '쉐도잉 15분, 표현 3개 외우기를 매일 해요.' },
  { name: 'SQL 기초 다지기', desc: 'SELECT부터 JOIN, 서브쿼리까지 예제로 익혀요.' },
  { name: '아침 공부 모임', desc: '출근 전 1시간, 각자 공부하고 인증해요.' },
  { name: 'CS 면접 준비', desc: '운영체제·네트워크·DB 질문 하루 3개씩 답변 정리.' },
  { name: '일본어 JLPT N3', desc: '단어 30개, 문법 2개씩 꾸준히 쌓아요.' },
];
const NICKNAMES = ['숲지기', '새싹', '도토리', '다람쥐', '공부하는곰', '열공이', '꾸준함', '올빼미', '아침형인간', '코딩요정', '책벌레', '느림보'];
const BACKGROUNDS = ['green', 'yellow', 'blue', 'pink', 'image1', 'image2', 'image3', 'image4'];
const HABITS = [
  '미라클모닝 6시 기상', '아침 챙겨 먹기', '책 10쪽 읽기', '공부한 내용 복습하기', '물 2L 마시기',
  '스트레칭 10분', '영단어 30개 외우기', '알고리즘 1문제', '강의 1개 듣기', '일기 쓰기',
  '30분 산책하기', '휴대폰 1시간 덜 보기', '블로그 TIL 작성', '12시 전에 자기', '플래너 쓰기', '오답 노트 정리',
];
const EMOJIS = ['👍', '🔥', '💚', '👏', '😍', '🎉', '💪', '🙌', '✨', '🌱'];
const FOCUS_SECONDS = [300, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600];

function buildStudies(passwordHash, now) {
  const today = toKstDate(now);

  const studies = Array.from({ length: STUDY_COUNT }, (_, i) => {
    const createdAt = new Date(now.getTime() - (STUDY_COUNT - i) * 48 * HOUR_MS - randInt(0, 12) * HOUR_MS);
    const topic = TOPICS[i % TOPICS.length];
    return {
      nickname: `${pick(NICKNAMES)}${randInt(1, 99)}`,
      name: i < TOPICS.length ? topic.name : `${topic.name} 2기`,
      description: topic.desc,
      backgroundKey: BACKGROUNDS[i % BACKGROUNDS.length],
      passwordHash,
      points: 0,
      createdAt,
      habits: [],
      focusSessions: [],
      emojis: [],
    };
  });

  // 스터디마다 활동량(0.25~0.95)을 다르게 줘서 통계 그래프가 스터디별로 달라지게 한다
  const recentStart = addDays(today, -(RECENT_DAYS - 1));
  studies.slice(0, FILLED).forEach((study, i) => {
    const activity = 0.25 + rand() * 0.7;
    const firstDay = toKstDate(study.createdAt);
    const from = firstDay > recentStart ? firstDay : recentStart;

    // 습관 2~3개, 활동량만큼의 확률로 매일 체크. 일부는 숨긴 습관 예시
    for (let h = 0; h < randInt(2, 3); h++) {
      const activeFrom = addDays(firstDay, randInt(0, 2));
      const inactiveFrom = h === 0 && i % 6 === 3 ? addDays(today, -randInt(2, 4)) : null;
      const checks = [];
      for (let day = from; day <= today; day = addDays(day, 1)) {
        if (day < activeFrom || (inactiveFrom && day >= inactiveFrom)) continue;
        if (rand() < activity) checks.push({ checkedOn: day });
      }
      const usedNames = study.habits.map((habit) => habit.name);
      const name = pick(HABITS.filter((n) => !usedNames.includes(n)));
      study.habits.push({ name, activeFrom, inactiveFrom, checks: { createMany: { data: checks } } });
    }

    // 집중 기록: 하루 0~3회, 활동량이 높을수록 자주. 스터디 생성 이후 ~ 지금 사이 시각만
    for (let day = from; day <= today; day = addDays(day, 1)) {
      if (rand() > activity) continue;
      for (let n = randInt(1, Math.ceil(activity * 3)); n > 0; n--) {
        const completedAt = new Date(day.getTime() + randInt(0, 23 * 60) * 60 * 1000 - 9 * HOUR_MS);
        if (completedAt < study.createdAt || completedAt > now) continue;
        const plannedSeconds = pick(FOCUS_SECONDS);
        const earnedPoints = calcFocusPoints(plannedSeconds);
        study.focusSessions.push({ plannedSeconds, earnedPoints, completedAt });
        study.points += earnedPoints;
      }
    }
  });

  // 이모지 100개: 19개 스터디에 돌아가며 종류를 하나씩 추가 (스터디당 5~6종)
  for (let e = 0; e < EMOJI_COUNT; e++) {
    studies[e % FILLED].emojis.push({ emoji: EMOJIS[Math.floor(e / FILLED)], count: randInt(1, 45) });
  }

  return studies.map(({ habits, focusSessions, emojis, ...study }) => ({
    ...study,
    habits: { create: habits },
    focusSessions: { createMany: { data: focusSessions } },
    emojis: { createMany: { data: emojis } },
  }));
}

try {
  const now = new Date();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.study.deleteMany(); // Cascade로 습관·체크·집중·이모지도 함께 삭제

  for (const data of buildStudies(passwordHash, now)) {
    await prisma.study.create({ data });
  }

  const [studies, habits, checks, sessions, emojis] = await Promise.all([
    prisma.study.count(),
    prisma.habit.count(),
    prisma.habitCheck.count(),
    prisma.focusSession.count(),
    prisma.studyEmoji.count(),
  ]);
  console.log(`seed 완료: 스터디 ${studies}, 습관 ${habits}, 습관 체크 ${checks}, 집중 기록 ${sessions}, 이모지 ${emojis}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
