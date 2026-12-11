import { Router } from 'express';
import { createFocusSession } from '../controllers/focus.controller.js';

// /studies/:studyId/focus — 집중 기록·포인트
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

router.post('/', createFocusSession);

export default router;
