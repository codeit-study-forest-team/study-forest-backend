import { Router } from 'express';
import { getWeatherInfo } from '../controllers/weather.controller.js';

// /weather — 랜딩 페이지 "오늘의 공부 날씨" 위젯
const router = Router();

router.get('/', getWeatherInfo);

export default router;
