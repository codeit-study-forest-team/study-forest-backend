import HttpException from './HttpException.js';

// 404 : 스터디·습관 등 대상이 없음
class NotFoundException extends HttpException {
  constructor(message) {
    super({ status: 404, name: 'Not Found', message });
  }
}

export default NotFoundException;
