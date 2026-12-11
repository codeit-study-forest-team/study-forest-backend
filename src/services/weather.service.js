import HttpException from '../exceptions/HttpException.js';
import { CITIES, DEFAULT_LOCATION, KOREA_BOUNDS, RECOMMENDATIONS } from '../constants/weather.js';
import { latLonToGrid } from '../utils/kmaGrid.js';
import { buildSummary, decideCondition, feelsLike, hourLabel } from '../utils/weatherCondition.js';

const KMA_BASE_URL = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0';
const REQUEST_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 기상청 자료는 1시간 단위로 바뀌어서 10분 캐시면 충분하다
const MAX_CACHE_SIZE = 500;
const HOURLY_COUNT = 4;
const HOURLY_STEP = 3; // 단기예보는 3시간 간격으로 보여준다

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 격자(nx,ny)별 응답 캐시. 같은 동네 요청이 몰려도 기상청은 10분에 한 번만 부른다 (일일 호출 한도 보호)
const cache = new Map();

// errorHandler는 HttpException만 상태 코드를 그대로 내보낸다 (일반 Error는 500)
const ERROR_NAMES = { 500: 'Internal Server Error', 502: 'Bad Gateway' };
function weatherError(status, message) {
  return new HttpException({ status, name: ERROR_NAMES[status], message });
}

// Date → KST 기준 날짜·시각 조각
function kst(date) {
  const d = new Date(date.getTime() + KST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    ymd: `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`,
    hh: pad(d.getUTCHours()),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

/*
 * 요청할 발표 시각(base_date, base_time) 계산
 * - 초단기실황(HH00)·초단기예보(HH30): 매시 40~45분쯤 올라오므로 45분 전 시각의 정시를 쓴다
 * - 단기예보: 오늘 02시 발표분(02:10 이후 제공)에 오늘 최고·최저 기온과 3일치 예보가 다 있다.
 *   그 전(00:00~02:14)에는 어제 23시 발표분을 쓴다
 */
function baseTimes(now) {
  const recent = kst(new Date(now.getTime() - 45 * MINUTE_MS));
  const today = kst(now);
  const isBeforeVilage = today.hour < 2 || (today.hour === 2 && today.minute < 15);
  const yesterday = kst(new Date(now.getTime() - 24 * 60 * MINUTE_MS));

  return {
    ncst: { base_date: recent.ymd, base_time: `${recent.hh}00` },
    ultra: { base_date: recent.ymd, base_time: `${recent.hh}30` },
    vilage: isBeforeVilage
      ? { base_date: yesterday.ymd, base_time: '2300' }
      : { base_date: today.ymd, base_time: '0200' },
  };
}

async function callKma(operation, { nx, ny, ...base }, numOfRows) {
  const serviceKey = process.env.WEATHER_API_KEY;
  if (!serviceKey) throw weatherError(500, '날씨 API 키가 설정되지 않았습니다.');

  const params = new URLSearchParams({
    serviceKey, // 공공데이터포털 "일반 인증키(Decoding)"를 넣는다. URLSearchParams가 인코딩해준다
    dataType: 'JSON',
    pageNo: '1',
    numOfRows: String(numOfRows),
    nx: String(nx),
    ny: String(ny),
    ...base,
  });

  const res = await fetch(`${KMA_BASE_URL}/${operation}?${params}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await res.text();

  // 인증키 오류 등은 dataType=JSON이어도 다른 형식으로 오고, 자료 없음은 resultCode로 온다
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`기상청 ${operation} 응답 오류: ${text.slice(0, 200)}`);
  }
  const header = body.response?.header;
  if (header?.resultCode !== '00') {
    const detail = header ? `${header.resultCode} ${header.resultMsg}` : text.slice(0, 200);
    throw new Error(`기상청 ${operation} 응답 오류: ${detail}`);
  }
  return body.response.body.items.item;
}

// 기상청 응답 목록 → { 'YYYYMMDDHHmm': { TMP: 3, SKY: 1, ... } }
function groupByTime(items) {
  const byTime = {};
  for (const { fcstDate, fcstTime, category, fcstValue } of items) {
    const key = fcstDate + fcstTime;
    byTime[key] ??= {};
    byTime[key][category] = Number(fcstValue); // PCP('강수없음') 같은 글자 항목은 NaN이 되지만 쓰지 않는다
  }
  return byTime;
}

function nearestCityName(lat, lon) {
  let nearest = CITIES[0];
  let minDistance = Infinity;
  for (const city of CITIES) {
    // 좁은 범위라 경도 차이에 cos(위도)만 곱한 근사 거리로 충분하다
    const dLat = city.lat - lat;
    const dLon = (city.lon - lon) * Math.cos((lat * Math.PI) / 180);
    const distance = dLat * dLat + dLon * dLon;
    if (distance < minDistance) {
      minDistance = distance;
      nearest = city;
    }
  }
  return nearest.name;
}

// 좌표가 없거나 한국 밖이면 기본 위치(서울)
function resolveLocation(coords) {
  const { minLat, maxLat, minLon, maxLon } = KOREA_BOUNDS;
  if (!coords) return DEFAULT_LOCATION;
  const { lat, lon } = coords;
  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) return DEFAULT_LOCATION;
  return { name: nearestCityName(lat, lon), lat, lon };
}

async function fetchWeather(grid, now) {
  const base = baseTimes(now);
  const [ncstItems, ultraItems, vilageItems] = await Promise.all([
    callKma('getUltraSrtNcst', { ...grid, ...base.ncst }, 10),
    callKma('getUltraSrtFcst', { ...grid, ...base.ultra }, 60),
    callKma('getVilageFcst', { ...grid, ...base.vilage }, 1000),
  ]);

  const today = kst(now);

  // 현재: 실황(기온·습도·풍속·강수형태) + 초단기예보 가장 가까운 시각(하늘상태·낙뢰)
  const current = Object.fromEntries(ncstItems.map((i) => [i.category, Number(i.obsrValue)]));
  const ultraByTime = groupByTime(ultraItems);
  const nextUltra = ultraByTime[Object.keys(ultraByTime).sort()[0]] ?? {};

  // 단기예보: 오늘 최고·최저, 지금 시각 강수확률, 3시간 간격 예보
  const vilageByTime = groupByTime(vilageItems);
  const times = Object.keys(vilageByTime).sort();
  const todayTimes = times.filter((t) => t.startsWith(today.ymd));
  const todayTemps = todayTimes.map((t) => vilageByTime[t].TMP).filter(Number.isFinite);
  const findToday = (category) => todayTimes.map((t) => vilageByTime[t][category]).find(Number.isFinite);
  const high = findToday('TMX') ?? Math.max(...todayTemps);
  const low = findToday('TMN') ?? Math.min(...todayTemps);

  const nowKey = `${today.ymd}${today.hh}00`;
  const nowForecast = vilageByTime[times.find((t) => t >= nowKey)] ?? {};

  const temp = current.T1H;
  const pty = current.PTY;
  const sky = nextUltra.SKY ?? nowForecast.SKY;
  const condition = decideCondition({
    temp,
    pty,
    sky,
    lightning: nextUltra.LGT,
    month: today.month,
    hour: today.hour,
  });
  const feels = Math.round(feelsLike(temp, current.REH, current.WSD, today.month));

  // 지금 이후 3시간 간격(0·3·6·…시) 4개
  const firstHour = (Math.floor(today.hour / HOURLY_STEP) + 1) * HOURLY_STEP;
  const hourly = [];
  for (let i = 0; i < HOURLY_COUNT; i++) {
    const slot = kst(new Date(now.getTime() + (firstHour - today.hour + i * HOURLY_STEP) * 60 * MINUTE_MS));
    const forecast = vilageByTime[`${slot.ymd}${slot.hh}00`];
    if (!forecast) break;
    hourly.push({
      label: hourLabel(slot.hour),
      condition: decideCondition({ temp: forecast.TMP, pty: forecast.PTY, sky: forecast.SKY, month: slot.month, hour: slot.hour }),
      temp: Math.round(forecast.TMP),
    });
  }

  return {
    date: `${today.month}.${today.day} (${WEEKDAYS[today.weekday]})`,
    temp: Math.round(temp),
    summary: buildSummary({ condition, pty, sky, feels, pop: nowForecast.POP ?? 0 }),
    condition,
    high: Math.round(high),
    low: Math.round(low),
    ...RECOMMENDATIONS[condition],
    hourly,
  };
}

// coords: { lat, lon } | null
export async function getWeather(coords, now = new Date()) {
  const location = resolveLocation(coords);
  const grid = latLonToGrid(location.lat, location.lon);
  const key = `${grid.nx},${grid.ny}`;

  // 진행 중인 요청(Promise)도 캐시에 넣어서, 동시에 같은 격자 요청이 와도 기상청은 한 번만 부른다
  let entry = cache.get(key);
  if (!entry || entry.expiresAt < now.getTime()) {
    if (cache.size >= MAX_CACHE_SIZE) cache.clear();
    entry = { expiresAt: now.getTime() + CACHE_TTL_MS, promise: fetchWeather(grid, now) };
    cache.set(key, entry);
    entry.promise.catch(() => cache.delete(key)); // 실패는 캐시하지 않는다
  }

  try {
    const weather = await entry.promise;
    return { location: location.name, ...weather };
  } catch (err) {
    if (err instanceof HttpException) throw err;
    console.error(err);
    throw weatherError(502, '날씨 정보를 불러오지 못했습니다.');
  }
}
