import { StructError } from 'superstruct';
import { Prisma } from '../generated/prisma/client.ts';
import HttpException from '../exceptions/HttpException.js';
import BadRequestException from '../exceptions/BadRequestException.js';
import NotFoundException from '../exceptions/NotFoundException.js';

// 에러 처리 미들웨어 (모든 담당자 공통)
// - 컨트롤러·서비스에서 throw한 에러가 여기로 온다 (Express 5는 async 에러도 자동 전달)
// - 인자가 4개여야 에러 미들웨어로 인식하므로 next를 안 써도 지우면 안 된다
// - 응답은 Endpoint 명세(N-04)대로 { message } 형식
export default function errorHandler(err, req, res, next) {
  console.error(err);

  let exception = err;
  if (err instanceof StructError) {
    // superstruct 검증 실패 (structs/)
    exception = new BadRequestException(err.message);
  } else if (err instanceof SyntaxError && err.type === 'entity.parse.failed') {
    // 요청 body의 JSON 문법 오류
    exception = new BadRequestException('JSON 형식이 올바르지 않습니다.');
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
    // 수정·삭제할 대상이 없음
    exception = new NotFoundException('데이터를 찾을 수 없습니다.');
  } else if (!(err instanceof HttpException)) {
    exception = { status: 500, message: '서버 오류가 발생했습니다.' };
  }

  res.status(exception.status).json({ message: exception.message });
}
