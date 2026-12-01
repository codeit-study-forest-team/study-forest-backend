import { Router } from 'express';

// /auth — 회원가입, 로그인 (담당자가 채움)
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

export default router;
