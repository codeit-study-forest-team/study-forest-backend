import BadRequestException from '../exceptions/BadRequestException.js';
import * as emojiService from '../services/emoji.service.js';

function readStudyId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException('올바른 스터디 ID를 입력해 주세요.');
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw new BadRequestException('올바른 스터디 ID를 입력해 주세요.');
  }
  return id;
}

export async function addStudyEmoji(req, res) {
  const studyId = readStudyId(req.params.studyId);
  const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim() : '';
  if (!emoji || Array.from(emoji).length > 16) {
    throw new BadRequestException('이모지를 입력해 주세요.');
  }

  res.status(200).json(await emojiService.addStudyEmoji(studyId, emoji));
}
