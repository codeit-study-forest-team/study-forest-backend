// 서버에서 발생하는 에러를 상태 코드가 담긴 HttpException으로 만들어 errorHandler에 던진다
class HttpException extends Error {
  constructor({ status, name, message }) {
    super(message);
    this.status = status;
    this.name = name;
  }
}

export default HttpException;
