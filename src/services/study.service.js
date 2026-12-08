import bcrypt from 'bcrypt'
import { prisma } from '../utils/prisma.js'

const fields = ['nickname', 'name', 'description', 'background']
const limits = { nickname: 30, name: 50, description: 500 }
const backgrounds = new Set(['green', 'yellow', 'blue', 'pink', 'photo1', 'photo2', 'photo3', 'photo4'])
const publicFields = {
  id: true, nickname: true, name: true, description: true, background: true,
  points: true, createdAt: true, updatedAt: true,
  emojis: { select: { emoji: true, count: true }, orderBy: [{ count: 'desc' }, { emoji: 'asc' }], take: 3 },
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function readFields(body, partial) {
  const data = {}
  for (const field of fields) {
    if (partial && !Object.hasOwn(body, field)) continue
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (field === 'background') {
      if (!backgrounds.has(value)) fail(400, '올바른 배경을 선택해 주세요.')
    } else if (!value || value.length > limits[field]) {
      fail(400, `${field} 항목은 1~${limits[field]}자로 입력해 주세요.`)
    }
    data[field] = value
  }
  return data
}

function readPassword(body) {
  const password = body.password
  if (typeof password !== 'string' || !password.trim() || Buffer.byteLength(password) > 72) {
    fail(400, '비밀번호는 1~72바이트로 입력해 주세요.')
  }
  return password
}

function toResponse({ emojis, ...study }) {
  return { ...study, topEmojis: emojis }
}

export async function createStudy(body) {
  const data = readFields(body, false)
  const password = readPassword(body)
  if (password !== body.passwordConfirm) fail(400, '비밀번호가 일치하지 않습니다.')
  const passwordHash = await bcrypt.hash(password, 10)
  return toResponse(await prisma.study.create({ data: { ...data, passwordHash }, select: publicFields }))
}

export async function verifyStudyPassword(studyId, body) {
  const id = Number(studyId)
  if (!/^[1-9]\d*$/.test(studyId) || id > 2147483647) fail(400, '유효한 스터디 번호가 아닙니다.')
  const password = readPassword(body)
  const study = await prisma.study.findUnique({ where: { id }, select: { passwordHash: true } })
  if (!study) fail(404, '스터디를 찾을 수 없습니다.')
  if (!(await bcrypt.compare(password, study.passwordHash))) fail(401, '비밀번호가 일치하지 않습니다.')
  return id
}

export async function updateStudy(studyId, body) {
  const id = await verifyStudyPassword(studyId, body)
  const data = readFields(body, true)
  if (Object.keys(data).length === 0) fail(400, '수정할 값을 입력해 주세요.')
  try {
    return toResponse(await prisma.study.update({ where: { id }, data, select: publicFields }))
  } catch (error) {
    if (error.code === 'P2025') fail(404, '스터디를 찾을 수 없습니다.')
    throw error
  }
}
