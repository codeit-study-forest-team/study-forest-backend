import { Router } from 'express';

// /studies — 스터디 목록·생성·상세·수정·삭제 (담당자가 채움)
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

export default router;
