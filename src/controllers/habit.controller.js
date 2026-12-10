import BadRequestException from '../exceptions/BadRequestException.js';
import * as habitService from '../services/habit.service.js';

// PostgreSQL Int 범위 내의 양의 정수 ID만 허용한다.
function readId(value, label) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`올바른 ${label} ID를 입력해 주세요.`);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw new BadRequestException(`올바른 ${label} ID를 입력해 주세요.`);
  }
  return id;
}

function readHabitIds(req) {
  return {
    studyId: readId(req.params.studyId, '스터디'),
    habitId: readId(req.params.habitId, '습관'),
  };
}

function readName(body) {
  if (!body || Array.isArray(body) || typeof body.name !== 'string') {
    throw new BadRequestException('습관 이름을 입력해 주세요.');
  }
  const name = body.name.trim();
  if (!name || Array.from(name).length > 30) {
    throw new BadRequestException('습관 이름은 1~30자로 입력해 주세요.');
  }
  return name;
}

// Express 5가 async 핸들러에서 발생한 에러를 공통 errorHandler에 전달한다.
// GET /studies/:studyId/habits — 오늘 활성화된 습관과 체크 여부
export async function getHabits(req, res) {
  const studyId = readId(req.params.studyId, '스터디');
  res.json(await habitService.getHabits(studyId));
}

// POST /studies/:studyId/habits — { name }
export async function createHabit(req, res) {
  const studyId = readId(req.params.studyId, '스터디');
  const name = readName(req.body);
  res.status(201).json(await habitService.createHabit(studyId, name));
}

// PATCH /studies/:studyId/habits/:habitId — { name }
export async function updateHabit(req, res) {
  const { studyId, habitId } = readHabitIds(req);
  const name = readName(req.body);
  res.json(await habitService.updateHabit(studyId, habitId, name));
}

// DELETE /studies/:studyId/habits/:habitId — 기록을 보존하고 오늘부터 숨김
export async function hideHabit(req, res) {
  const { studyId, habitId } = readHabitIds(req);
  await habitService.hideHabit(studyId, habitId);
  res.status(204).end();
}

// PUT /studies/:studyId/habits/:habitId/check — 오늘 체크 (반복 요청 가능)
export async function checkHabit(req, res) {
  const { studyId, habitId } = readHabitIds(req);
  res.json(await habitService.checkHabit(studyId, habitId));
}

// DELETE /studies/:studyId/habits/:habitId/check — 오늘 체크 해제
export async function uncheckHabit(req, res) {
  const { studyId, habitId } = readHabitIds(req);
  res.json(await habitService.uncheckHabit(studyId, habitId));
}
