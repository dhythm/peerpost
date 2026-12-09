import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

const input = { feedbackId: 'feedback-3', points: 50 };

beforeEach(async () => {
  await store.reset();
});

it('配送済みの強みに贈ると、残量・書き手の通知・双方の履歴に反映する', async () => {
  const { today } = await store.state();
  const notices = await withActor('suzuki', store.notifications);
  const letter = async (id: string) =>
    (await store.inbox()).delivered.find((item) => item.id === id);
  expect(await letter(input.feedbackId)).toMatchObject({
    bonus: null,
    bonusRemaining: 70,
  });
  expect(await store.createBonus(input)).toEqual({
    points: 50,
    createdDate: today,
  });
  expect(await letter(input.feedbackId)).toMatchObject({
    bonus: { points: 50 },
    bonusRemaining: 20,
  });
  expect(await letter('feedback-1')).toMatchObject({
    bonus: { points: 30 },
    bonusRemaining: 20,
  });
  expect(await store.bonusSummary()).toMatchObject({
    grantedTotal: 80,
    granted: [
      { ...input, createdDate: today, user: { id: 'suzuki', name: '鈴木 咲' } },
      { feedbackId: 'feedback-1', points: 30, user: { id: 'sato' } },
    ],
    receivedTotal: 0,
    received: [],
  });
  await withActor('suzuki', async () => {
    expect(await store.notifications()).toEqual([
      {
        id: expect.any(String),
        type: 'bonus',
        text: '自分さんからピアボーナス50ptが届きました。',
        date: today,
        read: false,
      },
      ...notices,
    ]);
    expect(await store.bonusSummary()).toMatchObject({
      receivedTotal: 50,
      received: [
        { ...input, createdDate: today, user: { id: 'me', name: '自分' } },
      ],
      grantedTotal: 0,
      granted: [],
    });
  });
});

it.each([
  ['feedback-2', 50, 400, 'ピアボーナスは「強み」の手紙にだけ贈れます。'],
  ['feedback-5', 50, 400, '届いた手紙にだけ贈れます。'],
  ['feedback-4', 50, 404, '対象の手紙が見つかりません。'],
  ['feedback-12', 50, 404, '対象の手紙が見つかりません。'],
  ['feedback-3', 20, 400, 'ポイントは10・30・50のいずれかです。'],
])(
  '対象外の手紙やポイントを拒否する：%s / %i pt',
  async (feedbackId, points, status, message) => {
    await expect(
      store.createBonus({ feedbackId, points }),
    ).rejects.toMatchObject({ status, message });
  },
);

it('同じ手紙への二度目の付与を拒否する', async () => {
  await store.createBonus(input);
  await expect(store.createBonus(input)).rejects.toMatchObject({
    status: 400,
    message: 'この手紙にはボーナスを贈済みです。',
  });
  expect((await store.bonusSummary()).grantedTotal).toBe(80);
});

it('同じ開封分に50ptを2回贈れるが、3回目は上限を超える', async () => {
  const { today } = await store.state();
  const openDate = new Date(Date.parse(today) + 86400000)
    .toISOString()
    .slice(0, 10);
  await store.setOpenDate({ openDate });
  const write = () =>
    store.createFeedback({
      toUserId: 'sato',
      category: 'strength',
      body: '説明が分かりやすかったです。',
    });
  const first = await write();
  const second = await write();
  const third = await write();
  await store.advance(1);
  await withActor('sato', async () => {
    const give = (feedbackId: string) =>
      store.createBonus({ feedbackId, points: 50 });
    await give(first.id);
    await give(second.id);
    await expect(give(third.id)).rejects.toMatchObject({
      status: 400,
      message: 'この開封分の付与上限（100pt）を超えます。',
    });
    expect((await store.bonusSummary()).grantedTotal).toBe(100);
    expect(
      (await store.inbox()).delivered.find((item) => item.id === third.id),
    ).toMatchObject({ bonus: null, bonusRemaining: 0 });
  });
});

it('beta のユーザーの履歴に acme の付与を含めない', async () => {
  expect(await withActor('yamada', store.bonusSummary)).toEqual({
    receivedTotal: 0,
    received: [],
    grantedTotal: 0,
    granted: [],
  });
});
