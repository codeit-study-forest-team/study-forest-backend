import { Router } from 'express';

// /studies/:studyId/emojis — 응원 이모지 (담당자가 채움)
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

export default router;
