// 컨트롤러에서 next(err)로 넘긴 에러를 { message }로 응답한다. err.status가 없으면 500.
// next를 안 써도 지우면 안 된다: Express는 인자가 4개여야 에러 핸들러로 인식한다.
export default function errorHandler(err, req, res, next) {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || '서버 오류가 발생했습니다.' });
}
