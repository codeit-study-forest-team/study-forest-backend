import { prisma } from '../utils/prisma.js';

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
