import { Router } from 'express';
import { addStudyEmoji } from '../controllers/emoji.controller.js';

// /studies/:studyId/emojis — 응원 이모지 (담당자가 채움)
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

router.post('/', addStudyEmoji);

export default router;
