import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

const input = { feedbackId: 'feedback-2', text: '  前提を共有する  ' };

beforeEach(async () => {
  await store.reset();
});

it('配送済みの伸びしろから作成し、元の手紙とともに新しい順に一覧できる', async () => {
  const { today } = await store.state();
  const [letter] = (await store.review()).periods[0].growth;
  const [seeded] = await store.actions();
  const action = await store.createAction(input);
  expect(action).toEqual({
    id: expect.any(String),
    text: '前提を共有する',
    done: false,
    createdDate: today,
    feedback: {
      id: 'feedback-2',
      body: letter.body,
      createdDate: letter.createdDate,
      openDate: letter.openDate,
      fromUser: { id: 'tanaka', name: '田中 蓮' },
    },
  });
  expect(await store.actions()).toEqual([action, seeded]);
});

it.each([
  ['feedback-1', 400, 'アクションは「伸びしろ」の手紙から作れます。'],
  ['feedback-6', 400, '届いた手紙からのみ作れます。'],
  ['feedback-8', 404, '対象の手紙が見つかりません。'],
  ['feedback-13', 404, '対象の手紙が見つかりません。'],
])('%s からは作成できない', async (feedbackId, status, message) => {
  await expect(
    store.createAction({ ...input, feedbackId }),
  ).rejects.toMatchObject({ status, message });
});

it('完了・未完了を切り替え、本文を編集し、削除できる', async () => {
  const [seeded] = await store.actions();
  const action = await store.createAction(input);
  const done = await store.updateAction(action.id, { done: true });
  expect(done).toEqual({ ...action, done: true });
  expect(await store.actions()).toEqual([seeded, done]);
  await store.updateAction(action.id, { done: false });
  const edited = await store.updateAction(action.id, {
    text: '  資料に背景を書く  ',
  });
  expect(edited).toEqual({ ...action, text: '資料に背景を書く' });
  expect(await store.actions()).toEqual([edited, seeded]);
  expect(await store.deleteAction(action.id)).toEqual({ ok: true });
  expect(await store.actions()).toEqual([seeded]);
});

it('作成・更新時に本文を検証し、不正な完了状態も保存しない', async () => {
  const text = '🌱'.repeat(200);
  const action = await store.createAction({ ...input, text });
  for (const invalid of ['  ', text + '字', 123]) {
    const error = {
      status: 400,
      message: 'アクションは1文字以上200文字以内で入力してください。',
    };
    await expect(
      store.createAction({ ...input, text: invalid }),
    ).rejects.toMatchObject(error);
    await expect(
      store.updateAction(action.id, { text: invalid }),
    ).rejects.toMatchObject(error);
  }
  await expect(
    store.updateAction(action.id, { done: 'true' }),
  ).rejects.toMatchObject({ status: 400 });
  expect(await store.actions()).toContainEqual(action);
});

it.each(['sato', 'yamada'])(
  '%s は同僚・他テナントのアクションを閲覧・更新・削除できない',
  async (userId) => {
    const action = await store.createAction(input);
    await withActor(userId, async () => {
      expect(await store.actions()).toEqual([]);
      const missing = { status: 404, message: 'アクションが見つかりません。' };
      await expect(
        store.updateAction(action.id, { done: true }),
      ).rejects.toMatchObject(missing);
      await expect(store.deleteAction(action.id)).rejects.toMatchObject(
        missing,
      );
    });
    expect(await store.actions()).toContainEqual(action);
  },
);
