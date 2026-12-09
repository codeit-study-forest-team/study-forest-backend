import { Router } from 'express';
import { readStudyStats } from '../controllers/stats.controller.js';

const router = Router({ mergeParams: true });

router.get('/', readStudyStats);

export default router;
