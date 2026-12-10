import { Router } from 'express';
import {
  getHabits,
  createHabit,
  updateHabit,
  hideHabit,
  checkHabit,
  uncheckHabit,
} from '../controllers/habit.controller.js';

// /studies/:studyId/habits — 오늘의 습관 조회·추가·수정·숨김·체크
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

router.route('/').get(getHabits).post(createHabit);
router.route('/:habitId').patch(updateHabit).delete(hideHabit);
router.route('/:habitId/check').put(checkHabit).delete(uncheckHabit);

export default router;
