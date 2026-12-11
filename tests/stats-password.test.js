import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import bcrypt from 'bcrypt';
import express from 'express';
import statsRouter from '../src/routes/stats.routes.js';
import { prisma } from '../src/utils/prisma.js';

test('통계 조회는 해당 스터디의 비밀번호를 확인한 뒤에만 집계한다', async (t) => {
  const password = '테스트 % + 123';
  const hashes = [null, await bcrypt.hash(password, 4), await bcrypt.hash('other', 4)];
  const originalFind = prisma.study.findUnique;
  const originalTransaction = prisma.$transaction;
  t.after(() => {
    prisma.study.findUnique = originalFind;
    prisma.$transaction = originalTransaction;
  });
  prisma.study.findUnique = async ({ where }) =>
    hashes[where.id] ? { passwordHash: hashes[where.id] } : null;
  const transaction = t.mock.fn(async (read) => read({
    study: { findUnique: async () => ({ id: 1, name: '테스트', points: 0 }) },
    focusSession: { findMany: async () => [], aggregate: async () => ({ _sum: { earnedPoints: null } }) },
    habit: { findMany: async () => [] },
  }));
  prisma.$transaction = transaction;
  const app = express();
  app.use('/studies/:studyId/stats', statsRouter);
  app.use((err, req, res, next) => res.status(err.status ?? 500).json({ message: err.message }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const get = (id, value) => fetch(
    `http://127.0.0.1:${server.address().port}/studies/${id}/stats`,
    { headers: value ? { 'x-study-password': value } : {} },
  );
  const encoded = encodeURIComponent(password);
  assert.equal((await get(1)).status, 401);
  assert.equal((await get(1, 'wrong')).status, 401);
  assert.equal((await get(2, encoded)).status, 401);
  assert.equal((await get(1, '%zz')).status, 400);
  assert.equal((await get(3, encoded)).status, 404);
  assert.equal(transaction.mock.callCount(), 0);
  const response = await get(1, encoded);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual((await response.json()).study, { id: 1, name: '테스트' });
  assert.equal(transaction.mock.callCount(), 1);
});
