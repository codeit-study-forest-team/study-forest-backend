import BadRequestException from '../exceptions/BadRequestException.js';
import HttpException from '../exceptions/HttpException.js';
import { verifyStudyPassword } from '../services/study.service.js';
import { getStudyStats } from '../services/stats.service.js';
import { toKstDate } from '../utils/kstDate.js';

export async function readStudyStats(req, res) {
  const { studyId: rawId } = req.params;
  if (!/^\d+$/.test(rawId) || Number(rawId) < 1 || Number(rawId) > 2_147_483_647) {
    throw new BadRequestException('잘못된 스터디 ID입니다.');
  }

  const today = toKstDate();
  const { date } = req.query;
  let selectedDate = today;
  if (date !== undefined) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) {
      throw new BadRequestException('날짜는 YYYY-MM-DD 형식이어야 합니다.');
    }
    selectedDate = new Date(date);
    if (
      !Number.isFinite(selectedDate.getTime()) ||
      selectedDate.toISOString().slice(0, 10) !== date
    ) {
      throw new BadRequestException('유효한 날짜를 입력해 주세요.');
    }
    if (selectedDate > today) {
      throw new BadRequestException('미래 날짜는 조회할 수 없습니다.');
    }
  }

  res.set('Cache-Control', 'private, no-store');
  const encoded = req.get('x-study-password');
  if (!encoded) {
    throw new HttpException({ status: 401, name: 'Unauthorized', message: '스터디 비밀번호가 필요합니다.' });
  }
  let password;
  try {
    password = decodeURIComponent(encoded);
  } catch {
    throw new BadRequestException('비밀번호 인코딩이 잘못되었습니다.');
  }
  const studyId = await verifyStudyPassword(rawId, { password });
  res.json(await getStudyStats(studyId, selectedDate, today));
}
