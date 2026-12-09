import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

const blank = { toUserId: null, body: '' };
const complete = {
  toUserId: 'sato',
  category: 'growth',
  body: '  ありがとう  ',
};

beforeEach(async () => {
  await store.reset();
});

it('空の下書きを保存し、更新日順に一覧して削除できる', async () => {
  const first = await store.createDraft(blank);
  const second = await store.createDraft(blank);
  expect(first).toMatchObject({ toUser: null, body: '', category: 'strength' });
  const { today } = await store.advance(1);
  const updated = await store.updateDraft(first.id, complete);
  expect(updated).toMatchObject({
    id: first.id,
    toUser: { id: 'sato', name: '佐藤 葵' },
    category: 'growth',
    body: 'ありがとう',
    createdDate: first.createdDate,
    updatedDate: today,
  });
  expect((await store.drafts()).slice(0, 2)).toEqual([updated, second]);
  expect(await store.deleteDraft(first.id)).toEqual({ ok: true });
  expect(await store.drafts()).not.toContainEqual(updated);
});

it('宛先・カテゴリ・本文を検証する', async () => {
  const item = await store.createDraft(blank);
  for (const change of [
    { toUserId: 'me' },
    { toUserId: 'yamada' },
    { category: 'other' },
    { body: 123 },
    { body: '字'.repeat(1001) },
  ]) {
    const input = { ...blank, ...change };
    await expect(store.createDraft(input)).rejects.toMatchObject({
      status: 400,
    });
    await expect(store.updateDraft(item.id, input)).rejects.toMatchObject({
      status: 400,
    });
  }
  expect(await store.drafts()).toContainEqual(item);
});

it.each(['sato', 'yamada'])(
  '%s は同僚・他テナントの下書きを見たり操作したりできない',
  async (userId) => {
    const draft = await store.createDraft(complete);
    await withActor(userId, async () => {
      expect(await store.drafts()).toEqual([]);
      const missing = { status: 404, message: '下書きが見つかりません。' };
      await expect(store.updateDraft(draft.id, blank)).rejects.toMatchObject(
        missing,
      );
      await expect(store.deleteDraft(draft.id)).rejects.toMatchObject(missing);
      await expect(store.sendDraft(draft.id, complete)).rejects.toMatchObject(
        missing,
      );
    });
    expect(await store.drafts()).toContainEqual(draft);
  },
);

it('編集中の内容で手紙を封印し、下書きを削除する', async () => {
  const draft = await store.createDraft(blank);
  const sent = await store.sendDraft(draft.id, complete);
  expect(sent).toMatchObject({
    status: 'sealed',
    toUser: { id: 'sato' },
    category: 'growth',
    body: 'ありがとう',
  });
  expect(await store.sentFeedback()).toContainEqual(sent);
  expect((await store.drafts()).map(({ id }) => id)).not.toContain(draft.id);
});

it('宛先や本文のない送信は手紙を作らず、保存済みの下書きも変更しない', async () => {
  const draft = await store.createDraft(complete);
  const before = await store.sentFeedback();
  for (const change of [{ toUserId: null }, { body: '  ' }]) {
    await expect(
      store.sendDraft(draft.id, { ...complete, ...change }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await store.drafts()).toContainEqual(draft);
    expect(await store.sentFeedback()).toEqual(before);
  }
});
