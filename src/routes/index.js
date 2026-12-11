import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';
import emojiRouter from './emoji.routes.js';
import focusRouter from './focus.routes.js';
import habitRouter from './habit.routes.js';
import statsRouter from './stats.routes.js';
import studyRouter from './study.routes.js';
import weatherRouter from './weather.routes.js';

// 모든 라우터 연결은 여기서만 한다. 각자 자기 *.routes.js 안만 고치면 충돌이 나지 않는다.
const router = Router();

router.get('/health', getHealth);
// 더 구체적인 경로를 /studies 보다 먼저 연결한다
router.use('/studies/:studyId/habits', habitRouter);
router.use('/studies/:studyId/focus', focusRouter);
router.use('/studies/:studyId/emojis', emojiRouter);
router.use('/studies/:studyId/stats', statsRouter);
router.use('/studies', studyRouter);
router.use('/weather', weatherRouter);

export default router;
