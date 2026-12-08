import { Router } from 'express'
import { createStudy, updateStudy, verifyStudyPassword } from '../controllers/study.controller.js'

const router = Router()

router.post('/', createStudy)
router.patch('/:id', updateStudy)
router.post('/:id/verify-password', verifyStudyPassword)

export default router
