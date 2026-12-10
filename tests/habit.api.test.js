import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import habitRouter from '../src/routes/habit.routes.js';
import errorHandler from '../src/middlewares/errorHandler.js';
import notFound from '../src/middlewares/notFound.js';
import { prisma } from '../src/utils/prisma.js';
import { addDays, toKstDate } from '../src/utils/kstDate.js';

// 실제 DB를 사용하는 통합 테스트. 전용 스터디를 만들고 종료 시 해당 데이터만 정리한다.
describe('오늘의 습관 API (로컬 DB 통합 테스트)', { concurrency: false }, () => {
  let server;
  let origin;
  let study;
  let otherStudy;
  let habit;
  const studyIds = [];
  const today = toKstDate();
  const date = today.toISOString().slice(0, 10);

  async function request(path = '', { method = 'GET', body, studyId = study.id } = {}) {
    const response = await fetch(`${origin}/studies/${studyId}/habits${path}`, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      body: response.status === 204 ? null : await response.json(),
    };
  }

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/studies/:studyId/habits', habitRouter);
    app.use(notFound);
    app.use(errorHandler);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    origin = `http://127.0.0.1:${server.address().port}`;

    for (let i = 0; i < 2; i++) {
      const fixture = await prisma.study.create({
        data: {
          nickname: 'habit API 테스트',
          name: `습관 통합 테스트 ${i}`,
          description: '테스트가 종료되면 삭제되는 전용 데이터',
          backgroundKey: 'green',
          passwordHash: 'integration-test-only',
        },
      });
      studyIds.push(fixture.id);
      if (i === 0) study = fixture;
      else otherStudy = fixture;
    }
  });

  beforeEach(async () => {
    await prisma.habit.deleteMany({ where: { studyId: { in: studyIds } } });
    habit = await prisma.habit.create({
      data: { studyId: study.id, name: '기본 습관', activeFrom: addDays(today, -1) },
    });
  });

  after(async () => {
    try {
      // 이 실행에서 생성한 스터디만 삭제한다. 연결된 습관과 체크는 cascade로 정리된다.
      await prisma.study.deleteMany({ where: { id: { in: studyIds } } });
    } finally {
      if (server) await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      await prisma.$disconnect();
    }
  });

  it('추가·조회·이름 수정·체크·해제를 DB에 반영한다', async () => {
    const created = await request('', { method: 'POST', body: { name: '  매일 독서  ' } });
    assert.equal(created.status, 201);
    assert.equal(created.body.name, '매일 독서');
    assert.equal(created.body.studyId, study.id);
    assert.equal(created.body.activeFrom, date);
    assert.equal(created.body.checked, false);
    const id = created.body.id;

    const updated = await request(`/${id}`, { method: 'PATCH', body: { name: '독서 30분' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.name, '독서 30분');

    // 동시 중복 체크도 오늘 기록 한 건만 만든다.
    const checked = await Promise.all([
      request(`/${id}/check`, { method: 'PUT' }),
      request(`/${id}/check`, { method: 'PUT' }),
    ]);
    for (const result of checked) {
      assert.equal(result.status, 200);
      assert.deepEqual(result.body, { habitId: id, date, checked: true });
    }
    assert.equal(await prisma.habitCheck.count({ where: { habitId: id } }), 1);
    const listed = await request();
    assert.equal(listed.status, 200);
    assert.equal(listed.body.date, date);
    assert.equal(listed.body.habits.find((item) => item.id === id).checked, true);

    for (let i = 0; i < 2; i++) {
      const unchecked = await request(`/${id}/check`, { method: 'DELETE' });
      assert.equal(unchecked.status, 200);
      assert.deepEqual(unchecked.body, { habitId: id, date, checked: false });
    }
    assert.equal(await prisma.habitCheck.count({ where: { habitId: id } }), 0);
    assert.equal((await prisma.habit.findUnique({ where: { id } })).name, '독서 30분');
  });

  it('잘못된 ID와 이름은 400으로 거부하고 DB를 변경하지 않는다', async () => {
    for (const id of ['0', '-1', '1.5', '1e2', '01', 'abc', '2147483648', '99999999999999999999']) {
      assert.equal((await request('', { studyId: id })).status, 400);
      assert.equal((await request(`/${id}`, { method: 'DELETE' })).status, 400);
      assert.equal((await request(`/${id}/check`, { method: 'PUT' })).status, 400);
    }
    for (const body of [undefined, null, [], {}, { name: 123 }, { name: '' }, { name: '  ' }, { name: '가'.repeat(31) }]) {
      for (const [path, method] of [['', 'POST'], [`/${habit.id}`, 'PATCH']]) {
        const result = await request(path, { method, body });
        assert.equal(result.status, 400);
        assert.deepEqual(Object.keys(result.body), ['message']);
      }
    }
    assert.equal(await prisma.habit.count({ where: { studyId: study.id } }), 1);
    assert.equal((await prisma.habit.findUnique({ where: { id: habit.id } })).name, '기본 습관');
  });

  it('다른 스터디의 습관을 조회하거나 변경할 수 없다', async () => {
    const listed = await request('', { studyId: otherStudy.id });
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.body.habits, []);
    for (const [path, method, body] of [
      [`/${habit.id}`, 'PATCH', { name: '잘못된 수정' }],
      [`/${habit.id}`, 'DELETE'],
      [`/${habit.id}/check`, 'PUT'],
      [`/${habit.id}/check`, 'DELETE'],
    ]) {
      const result = await request(path, { method, body, studyId: otherStudy.id });
      assert.equal(result.status, 404);
    }
    assert.equal((await prisma.habit.findUnique({ where: { id: habit.id } })).name, '기본 습관');
    assert.equal(await prisma.habitCheck.count({ where: { habitId: habit.id } }), 0);
  });

  it('존재하지 않는 스터디나 습관은 404를 반환한다', async () => {
    const missingStudy = await prisma.study.create({
      data: { nickname: '테스트', name: '삭제할 테스트', description: '404 테스트', backgroundKey: 'green', passwordHash: 'test' },
    });
    studyIds.push(missingStudy.id);
    await prisma.study.delete({ where: { id: missingStudy.id } });
    assert.equal((await request('', { studyId: missingStudy.id })).status, 404);
    assert.equal((await request('', { method: 'POST', studyId: missingStudy.id, body: { name: '새 습관' } })).status, 404);
    const missingHabitId = habit.id;
    await prisma.habit.delete({ where: { id: missingHabitId } });
    for (const [path, method, body] of [
      [`/${missingHabitId}`, 'PATCH', { name: '수정' }],
      [`/${missingHabitId}`, 'DELETE'],
      [`/${missingHabitId}/check`, 'PUT'],
      [`/${missingHabitId}/check`, 'DELETE'],
    ]) {
      assert.equal((await request(path, { method, body })).status, 404);
    }
  });

  it('숨김은 습관과 과거·오늘의 체크 기록을 보존하고 반복해도 날짜가 바뀌지 않는다', async () => {
    await prisma.habitCheck.createMany({ data: [
      { habitId: habit.id, checkedOn: addDays(today, -1) },
      { habitId: habit.id, checkedOn: today },
    ] });
    for (let i = 0; i < 2; i++) {
      assert.equal((await request(`/${habit.id}`, { method: 'DELETE' })).status, 204);
    }
    const hidden = await prisma.habit.findUnique({ where: { id: habit.id } });
    assert.equal(hidden.inactiveFrom.getTime(), today.getTime());
    assert.equal(await prisma.habitCheck.count({ where: { habitId: habit.id } }), 2);
    assert.deepEqual((await request()).body.habits, []);
    for (const [path, method, body] of [
      [`/${habit.id}`, 'PATCH', { name: '수정' }],
      [`/${habit.id}/check`, 'PUT'],
      [`/${habit.id}/check`, 'DELETE'],
    ]) {
      assert.equal((await request(path, { method, body })).status, 404);
    }
  });

  it('오늘 활성화된 습관만 반환하고 체크 해제 시 어제 기록을 보존한다', async () => {
    await prisma.habit.createMany({ data: [
      { studyId: study.id, name: '내일 시작', activeFrom: addDays(today, 1) },
      { studyId: study.id, name: '오늘 숨김', activeFrom: addDays(today, -1), inactiveFrom: today },
      { studyId: study.id, name: '내일 숨김', activeFrom: addDays(today, -1), inactiveFrom: addDays(today, 1) },
    ] });
    await prisma.habitCheck.create({ data: { habitId: habit.id, checkedOn: addDays(today, -1) } });
    const listed = await request();
    assert.deepEqual(listed.body.habits.map((item) => item.name), ['기본 습관', '내일 숨김']);
    assert.equal(listed.body.habits[0].checked, false);
    assert.equal((await request(`/${habit.id}/check`, { method: 'PUT' })).status, 200);
    assert.equal((await request(`/${habit.id}/check`, { method: 'DELETE' })).status, 200);
    const remaining = await prisma.habitCheck.findMany({ where: { habitId: habit.id } });
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].checkedOn.getTime(), addDays(today, -1).getTime());
  });

  it('한국 날짜는 UTC 15시를 기준으로 바뀐다', () => {
    assert.equal(toKstDate(new Date('2026-12-08T14:59:59Z')).toISOString(), '2026-12-08T00:00:00.000Z');
    assert.equal(toKstDate(new Date('2026-12-08T15:00:00Z')).toISOString(), '2026-12-09T00:00:00.000Z');
  });
});
