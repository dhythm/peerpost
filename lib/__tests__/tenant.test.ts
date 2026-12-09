import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('所属テナントのメンバーだけをユーザー順で返す', async () => {
  const acme = await withActor('me', store.members);
  expect(acme.map((user) => user.name)).toEqual([
    '自分',
    '佐藤 葵',
    '田中 蓮',
    '鈴木 咲',
    '高橋 颯',
    '伊藤 凛',
  ]);
  expect(acme.filter((user) => user.isMe)).toMatchObject([
    { id: 'me', role: 'admin' },
  ]);
  const beta = await withActor('yamada', store.members);
  expect(beta.map((user) => user.id)).toEqual([
    'yamada',
    'nakamura',
    'kobayashi',
    'kato',
  ]);
});

it('他テナント宛の作成を拒否し、他テナントのIDを開示しない', async () => {
  await expect(
    withActor('me', () =>
      store.createFeedback({
        toUserId: 'yamada',
        category: 'strength',
        body: 'ありがとう',
      }),
    ),
  ).rejects.toMatchObject({ status: 400 });
  const [foreign] = await withActor('yamada', store.sentFeedback);
  await expect(
    withActor('me', () => store.deleteFeedback(foreign.id)),
  ).rejects.toMatchObject({ status: 404 });
});

it('テナントの集計に他の組織のデータを含めない', async () => {
  expect((await withActor('me', store.analytics)).totals.feedbackTotal).toBe(
    11,
  );
  expect(
    (await withActor('yamada', store.analytics)).totals.feedbackTotal,
  ).toBe(3);
});

it('開封日の設定は自組織の管理者のみ、変更後の新規投稿のみが対象', async () => {
  const { today } = await store.state();
  const openDate = `${Number(today.slice(0, 4)) + 1}-01-01`;
  const beta = await withActor('yamada', store.me);
  await expect(
    withActor('sato', () => store.setOpenDate({ openDate })),
  ).rejects.toMatchObject({ status: 403 });
  for (const value of [today, '2030-02-30', '翌日'])
    await expect(store.setOpenDate({ openDate: value })).rejects.toMatchObject({
      status: 400,
    });
  const before = await store.sentFeedback();
  expect(await store.setOpenDate({ openDate })).toEqual({ openDate });
  expect(await store.sentFeedback()).toEqual(before);
  expect(
    await store.createFeedback({
      toUserId: 'sato',
      body: '新規',
      category: 'strength',
    }),
  ).toMatchObject({ openDate });
  expect(await withActor('yamada', store.me)).toEqual(beta);
});
