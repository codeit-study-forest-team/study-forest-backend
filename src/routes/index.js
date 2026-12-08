import { Router } from 'express'
import studyRoutes from './study.routes.js'

const router = Router()
router.use('/studies', studyRoutes)

export default router
