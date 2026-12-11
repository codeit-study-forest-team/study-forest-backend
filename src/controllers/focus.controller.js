import { MAX_FOCUS_SECONDS, MIN_FOCUS_SECONDS } from '../constants/focus.js';
import BadRequestException from '../exceptions/BadRequestException.js';
import { completeFocus } from '../services/focus.service.js';

// POST /studies/:studyId/focus
// 요청: { plannedSeconds } 설정했던 집중 시간(초)
// 응답 201: { earnedPoints, totalPoints }
// Express 5는 async 함수에서 던진 에러를 errorHandler로 넘겨준다
export async function createFocusSession(req, res) {
  const studyId = Number(req.params.studyId);
  const { plannedSeconds } = req.body ?? {};

  if (!Number.isInteger(studyId) || studyId < 1) {
    throw new BadRequestException('잘못된 스터디 ID입니다.');
  }
  if (
    !Number.isInteger(plannedSeconds) ||
    plannedSeconds < MIN_FOCUS_SECONDS ||
    plannedSeconds > MAX_FOCUS_SECONDS
  ) {
    throw new BadRequestException(`집중 시간은 ${MIN_FOCUS_SECONDS}초 이상 ${MAX_FOCUS_SECONDS}초 이하의 정수여야 합니다.`);
  }

  const result = await completeFocus(studyId, plannedSeconds);
  res.status(201).json(result);
}
