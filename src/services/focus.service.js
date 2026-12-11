import NotFoundException from '../exceptions/NotFoundException.js';
import { prisma } from '../utils/prisma.js';
import { calcFocusPoints } from '../utils/focusPoints.js';

// 집중 완료: 기록 추가 + 스터디 포인트 적립을 한 트랜잭션으로 처리한다
export async function completeFocus(studyId, plannedSeconds) {
  const earnedPoints = calcFocusPoints(plannedSeconds);

  return prisma.$transaction(async (tx) => {
    const study = await tx.study.findUnique({ where: { id: studyId }, select: { id: true } });
    if (!study) {
      throw new NotFoundException('스터디를 찾을 수 없습니다.');
    }

    await tx.focusSession.create({ data: { studyId, plannedSeconds, earnedPoints } });

    // 조회한 값에 더하지 않고 increment로 올려야 동시 요청에도 포인트가 덮어써지지 않는다
    const updated = await tx.study.update({
      where: { id: studyId },
      data: { points: { increment: earnedPoints } },
      select: { points: true },
    });

    return { earnedPoints, totalPoints: updated.points };
  });
}
