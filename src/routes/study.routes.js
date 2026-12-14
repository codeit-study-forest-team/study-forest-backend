import { Router } from 'express';
import { createStudy, getStudies, getStudy, updateStudy, deleteStudy, verifyStudyPassword } from '../controllers/study.controller.js';

// /studies — 스터디 목록·생성·상세·수정·삭제
// mergeParams: 부모 경로의 :studyId를 req.params에서 쓸 수 있게 한다
const router = Router({ mergeParams: true });

// 목록(GET) : 홈(박성식) / 생성(POST) : 스터디 만들기(이휘영)가 .post(createStudy)로 이어 붙인다
router.route('/').get(getStudies).post(createStudy);
router.get('/:id', getStudy);
router.patch('/:id', updateStudy);
router.delete('/:id', deleteStudy);
router.post('/:id/verify-password', verifyStudyPassword);

export default router;
