import { Router } from 'express';

// /studies/:studyId/habits — 습관 조회·추가·수정·삭제·체크 (담당자가 채움)
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

export default router;
