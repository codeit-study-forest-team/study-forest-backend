// 배포 연결 확인용. DB 연결 후 db 값을 실제 확인 결과로 바꾼다.
export function getHealth(req, res) {
  res.json({ status: 'ok', db: 'not-connected' });
}
