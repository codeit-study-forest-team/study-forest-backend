import {
  object,
  string,
  integer,
  min,
  size,
  enums,
  optional,
  coerce,
  defaulted,
} from 'superstruct';

// GET /studies 쿼리 검증
// - 쿼리스트링은 모두 문자열로 들어오므로 숫자로 바꾸고(coerce) 기본값(defaulted)을 넣는다
// - 잘못된 값이면 StructError -> errorHandler가 400으로 응답
const GetStudyListRequestStruct = object({
  // 건너뛸 개수. 더보기를 누를 때마다 limit만큼 늘어난다
  offset: defaulted(
    coerce(min(integer(), 0), string(), (value) => Number(value)),
    0,
  ),
  limit: defaulted(
    coerce(size(integer(), 1, 50), string(), (value) => Number(value)),
    6,
  ),
  // recent : 최근 순, oldest : 오래된 순, points_desc : 많은 포인트 순, points_asc : 적은 포인트 순
  sort: defaulted(enums(['recent', 'oldest', 'points_desc', 'points_asc']), 'recent'),
  // 스터디 이름, 소개, 닉네임 검색. 앞뒤 공백 제거, 빈 값이면 전체
  keyword: optional(coerce(string(), string(), (value) => value.trim())),
});

export default GetStudyListRequestStruct;
