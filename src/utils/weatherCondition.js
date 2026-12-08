import { COLD_TEMP, HEAT_TEMP, PTY_TEXT, SKY_TEXT, SUN_HOURS } from '../constants/weather.js';

// 기상청 강수형태(PTY) → 'rain' | 'snow' | null
// 1 비, 2 비/눈, 4 소나기, 5 빗방울, 6 빗방울눈날림 → rain / 3 눈, 7 눈날림 → snow
export function precipitationType(pty) {
  if ([1, 2, 4, 5, 6].includes(pty)) return 'rain';
  if ([3, 7].includes(pty)) return 'snow';
  return null;
}

export function isNight(month, hour) {
  const [sunrise, sunset] = SUN_HOURS[month - 1];
  return hour < sunrise || hour >= sunset;
}

/*
 * 위젯 condition 결정. 우선순위: 폭염·한파 > 천둥번개 > 비·눈 > 하늘 상태
 * month: 1~12, hour: 0~23 (KST)
 */
export function decideCondition({ temp, pty, sky, lightning = 0, month, hour }) {
  if (temp >= HEAT_TEMP) return 'heat';
  if (temp <= COLD_TEMP) return 'cold';
  if (lightning > 0) return 'thunder';
  const precipitation = precipitationType(pty);
  if (precipitation) return precipitation;
  if (sky === 1) return isNight(month, hour) ? 'clear_night' : 'sunny';
  return 'cloudy';
}

/*
 * 체감온도 (기상청 산출식)
 * - 여름(5~9월): 기온 + 습도로 계산 (Stull 습구온도 이용)
 * - 겨울(10~4월): 기온 + 풍속으로 계산. 기온 10°C 이하, 풍속 4.8km/h 이상일 때만 적용
 */
export function feelsLike(temp, humidity, windMs, month) {
  if (month >= 5 && month <= 9) {
    const rh = humidity;
    const tw =
      temp * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
      Math.atan(temp + rh) -
      Math.atan(rh - 1.67633) +
      0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
      4.686035;
    return -0.2442 + 0.55399 * tw + 0.45535 * temp - 0.0022 * tw * tw + 0.00278 * tw * temp + 3.0;
  }

  const windKmh = windMs * 3.6;
  if (temp > 10 || windKmh < 4.8) return temp;
  const v = Math.pow(windKmh, 0.16);
  return 13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * v * temp;
}

// 기온 아래 한 줄 설명. 예) '맑음 · 체감 0°', '비 · 강수확률 80%', '폭염 · 체감 36°'
export function buildSummary({ condition, pty, sky, feels, pop }) {
  if (condition === 'heat') return `폭염 · 체감 ${feels}°`;
  if (condition === 'cold') return `한파 · 체감 ${feels}°`;
  if (condition === 'thunder') return `뇌우 · 강수확률 ${pop}%`;
  if (condition === 'rain' || condition === 'snow') return `${PTY_TEXT[pty]} · 강수확률 ${pop}%`;
  return `${SKY_TEXT[sky] ?? '흐림'} · 체감 ${feels}°`;
}

// 시간대별 예보 라벨. 예) 0 → '자정', 9 → '오전 9시', 12 → '정오', 18 → '저녁 6시'
export function hourLabel(hour) {
  if (hour === 0) return '자정';
  if (hour === 12) return '정오';
  if (hour < 6) return `새벽 ${hour}시`;
  if (hour < 12) return `오전 ${hour}시`;
  if (hour < 18) return `오후 ${hour - 12}시`;
  if (hour < 21) return `저녁 ${hour - 12}시`;
  return `밤 ${hour - 12}시`;
}
