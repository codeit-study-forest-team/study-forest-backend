// 집중 성공 포인트: 기본 3점 + 10분마다 1점
export function calcFocusPoints(plannedSeconds) {
  return 3 + Math.floor(plannedSeconds / 600);
}
