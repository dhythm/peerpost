import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import { nextOpenDate } from '../domain';
import store from '../store';

const input = {
  toUserId: 'sato',
  category: 'strength',
  body: '  ありがとう  ',
};
beforeEach(async () => {
  await store.reset();
});

it('宛先・本文・カテゴリを検証する', async () => {
  for (const change of [
    { toUserId: 'me' },
    { toUserId: 'missing' },
    { body: '  ' },
    { body: 'あ'.repeat(1001) },
    { category: 'other' },
  ])
    await expect(
      store.createFeedback({ ...input, ...change }),
    ).rejects.toMatchObject({ status: 400 });
});

it('作成した本文が送信一覧の先頭に載り、開封前は削除できる', async () => {
  const item = await store.createFeedback(input);
  expect(item).toMatchObject({
    toUser: { id: 'sato', name: '佐藤 葵' },
    body: 'ありがとう',
    status: 'sealed',
  });
  expect((await store.sentFeedback())[0]).toEqual(item);
  expect(await store.deleteFeedback(item.id)).toEqual({ ok: true });
  expect(await store.sentFeedback()).not.toContainEqual(item);
});

it('他人の投稿と開封済みの投稿は削除できない', async () => {
  const item = await store.createFeedback(input);
  await expect(
    withActor('sato', () => store.deleteFeedback(item.id)),
  ).rejects.toMatchObject({ status: 403 });
  const { today } = await store.advance(100);
  await expect(store.deleteFeedback(item.id)).rejects.toMatchObject({
    status: 400,
  });
  expect((await store.createFeedback(input)).openDate).toBe(
    nextOpenDate(today),
  );
});

it('四半期末当日は次の四半期末を選ぶ', () => {
  expect(nextOpenDate('2028-02-29')).toBe('2028-03-31');
  expect(nextOpenDate('2028-03-31')).toBe('2028-06-30');
  expect(nextOpenDate('2028-06-30')).toBe('2028-09-30');
  expect(nextOpenDate('2028-09-30')).toBe('2028-12-31');
  expect(nextOpenDate('2028-12-31')).toBe('2029-03-31');
});
