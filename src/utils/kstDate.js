const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// 한국 날짜 기준으로 자른 날짜를 UTC 자정 Date로 돌려준다 (Prisma @db.Date 저장·비교용)
export function toKstDate(date = new Date()) {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()));
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}
