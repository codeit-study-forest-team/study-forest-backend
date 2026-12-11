import BadRequestException from '../exceptions/BadRequestException.js';
import { getWeather } from '../services/weather.service.js';

// GET /weather?lat=37.56&lon=126.97
// lat, lon을 둘 다 안 보내면 서울(기본 위치) 날씨를 준다. 위치 권한이 없을 때 프론트는 그냥 빼고 보내면 된다
export async function getWeatherInfo(req, res) {
  const { lat, lon } = req.query;
  let coords = null;

  if (lat !== undefined || lon !== undefined) {
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (lat === '' || lon === '' || !Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      throw new BadRequestException('위도(lat)와 경도(lon)는 숫자로 함께 보내야 합니다.');
    }
    coords = { lat: latNum, lon: lonNum };
  }

  res.json(await getWeather(coords));
}
