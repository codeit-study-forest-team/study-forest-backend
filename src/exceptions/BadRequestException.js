import HttpException from './HttpException.js';

// 400 : 필수값 누락, 형식 오류
class BadRequestException extends HttpException {
  constructor(message) {
    super({ status: 400, name: 'Bad Request', message });
  }
}

export default BadRequestException;
