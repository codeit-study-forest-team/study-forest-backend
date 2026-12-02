import { create } from 'superstruct';
import * as studyService from '../services/study.service.js';
import GetStudyListRequestStruct from '../structs/study/GetStudyListRequestStruct.js';

// Study 컨트롤러 : 요청 검증 -> service 호출 -> 응답
// - Express 5는 async 핸들러에서 발생한 에러를 자동으로 errorHandler에 전달

// 스터디 목록 : GET /studies?offset=0&limit=6&sort=recent&keyword=토익 (홈 - 박성식)
const getStudies = async (req, res) => {
  const { offset, limit, sort, keyword } = create(req.query, GetStudyListRequestStruct);

  const result = await studyService.getStudies({
    offset,
    limit,
    sort,
    keyword,
  });

  res.status(200).json(result);
};

export { getStudies };
