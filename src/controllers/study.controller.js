import * as studies from '../services/study.service.js'

export async function createStudy(req, res) {
  res.status(201).json(await studies.createStudy(req.body ?? {}))
}

export async function updateStudy(req, res) {
  res.json(await studies.updateStudy(req.params.id, req.body ?? {}))
}

export async function verifyStudyPassword(req, res) {
  await studies.verifyStudyPassword(req.params.id, req.body ?? {})
  res.json({ verified: true })
}
