import NotFoundException from '../exceptions/NotFoundException.js';
import { prisma } from '../utils/prisma.js';

export async function addStudyEmoji(studyId, emoji) {
  const study = await prisma.study.findUnique({ where: { id: studyId }, select: { id: true } });
  if (!study) throw new NotFoundException('스터디를 찾을 수 없습니다.');

  return prisma.studyEmoji.upsert({
    where: { studyId_emoji: { studyId, emoji } },
    create: { studyId, emoji, count: 1 },
    update: { count: { increment: 1 } },
    select: { emoji: true, count: true },
  });
}
