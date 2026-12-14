import HttpException from '../exceptions/HttpException.js';
import { prisma } from '../utils/prisma.js';
import { addDays, toKstDate } from '../utils/kstDate.js';

// Study 서비스 : 비즈니스 로직 + Prisma 호출 (req, res는 모른다)

// 정렬 : 값이 같으면 id로 순서를 고정해 더보기 때 중복·누락이 없게 한다
const ORDER_BY = {
  recent: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  points_desc: [{ points: 'desc' }, { id: 'desc' }],
  points_asc: [{ points: 'asc' }, { id: 'asc' }],
};

// 스터디 목록 (홈 S-02~05)
// - 검색(keyword) -> 정렬(sort) -> 더보기(offset, limit) 순서로 처리
// - select로 카드에 필요한 필드만 조회 (passwordHash는 내보내지 않는다)
// - 상위 이모지 3개(E-02)는 스터디 상세(이재준) 응답의 topEmojis와 같은 모양
// - 랜딩(정지나)도 sort=points_desc&limit=3으로 이 API를 재사용할 수 있다
const getStudies = async ({ offset, limit, sort, keyword }) => {
  const where = {};
  if (keyword) {
    where.OR = [
      { name: { contains: keyword, mode: 'insensitive' } },
      { description: { contains: keyword, mode: 'insensitive' } },
      { nickname: { contains: keyword, mode: 'insensitive' } },
    ];
  }

  // 배열형 트랜잭션 : 개수와 목록을 같은 시점 기준으로 조회
  const [totalCount, studies] = await prisma.$transaction([
    prisma.study.count({ where }),
    prisma.study.findMany({
      where,
      select: {
        id: true,
        nickname: true,
        name: true,
        description: true,
        backgroundKey: true,
        points: true,
        createdAt: true,
        emojis: {
          select: { emoji: true, count: true },
          orderBy: [{ count: 'desc' }, { emoji: 'asc' }],
          take: 3,
        },
      },
      orderBy: ORDER_BY[sort],
      skip: offset,
      take: limit,
    }),
  ]);

  // flat화 : emojis -> topEmojis (Endpoint 명세 응답 이름)
  const result = studies.map(({ emojis, ...study }) => ({
    ...study,
    topEmojis: emojis,
  }));

  return {
    studies: result,
    totalCount,
    hasMore: offset + result.length < totalCount,
  };
};

export { getStudies };

export async function getStudy(studyId) {
  const id = Number(studyId)
  if (!/^[1-9]\d*$/.test(String(studyId)) || id > 2147483647) {
    fail(400, '유효한 스터디 번호가 아닙니다.')
  }

  const today = toKstDate()
  const firstDay = addDays(today, -6)
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(firstDay, index))
  const study = await prisma.study.findUnique({
    where: { id },
    select: {
      ...publicFields,
      // 상세 페이지는 새로 추가된 이모지도 바로 보여줘야 하므로 상위 3개 제한을 적용하지 않는다.
      emojis: {
        select: { emoji: true, count: true },
        orderBy: [{ count: 'desc' }, { emoji: 'asc' }],
      },
      habits: {
        // 최근 7일 중 하루라도 활성화되어 있던 습관을 포함한다.
        where: {
          activeFrom: { lte: today },
          OR: [{ inactiveFrom: null }, { inactiveFrom: { gt: firstDay } }],
        },
        select: {
          id: true,
          name: true,
          activeFrom: true,
          inactiveFrom: true,
          checks: {
            where: { checkedOn: { gte: firstDay, lte: today } },
            select: { checkedOn: true },
          },
        },
        orderBy: { id: 'asc' },
      },
    },
  })
  if (!study) fail(404, '스터디를 찾을 수 없습니다.')

  const habits = study.habits.map(({ checks, activeFrom, inactiveFrom, ...habit }) => {
    const checkedDates = new Set(checks.map(({ checkedOn }) => checkedOn.toISOString().slice(0, 10)))
    return {
      ...habit,
      days: weekDates.map((date) => {
        if (date < activeFrom || (inactiveFrom && date >= inactiveFrom)) return null
        return checkedDates.has(date.toISOString().slice(0, 10))
      }),
    }
  })

  return { ...toResponse(study), today: today.toISOString().slice(0, 10), habits }
}

import bcrypt from 'bcrypt'

const fields = ['nickname', 'name', 'description', 'background']
const limits = { nickname: 20, name: 30, description: 500 }
const backgrounds = new Set(['green', 'yellow', 'blue', 'pink', 'image1', 'image2', 'image3', 'image4'])
const publicFields = {
  id: true, nickname: true, name: true, description: true, backgroundKey: true,
  points: true, createdAt: true,
  emojis: { select: { emoji: true, count: true }, orderBy: [{ count: 'desc' }, { emoji: 'asc' }], take: 3 },
}

function fail(status, message) {
  throw new HttpException({ status, name: 'StudyRequestError', message })
}

function readFields(body, partial) {
  const data = {}
  for (const field of fields) {
    if (partial && !Object.hasOwn(body, field)) continue
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (field === 'background') {
      if (!backgrounds.has(value.replace(/^photo([1-4])$/, 'image$1'))) fail(400, '올바른 배경을 선택해 주세요.')
    } else if (!value || value.length > limits[field]) {
      fail(400, `${field} 항목은 1~${limits[field]}자로 입력해 주세요.`)
    }
    if (field === 'background') data.backgroundKey = value.replace(/^photo([1-4])$/, 'image$1')
    else data[field] = value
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
  return { ...study, background: study.backgroundKey.replace(/^image([1-4])$/, 'photo$1'), topEmojis: emojis }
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

export async function deleteStudy(studyId, body) {
  const id = await verifyStudyPassword(studyId, body)
  try {
    await prisma.study.delete({ where: { id } })
  } catch (error) {
    if (error.code === 'P2025') fail(404, '스터디를 찾을 수 없습니다.')
    throw error
  }
}
