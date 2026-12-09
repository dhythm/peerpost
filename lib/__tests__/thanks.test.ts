import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

const input = { feedbackId: 'feedback-3', body: '  ありがとうございます。  ' };

beforeEach(async () => {
  await store.reset();
});

it('お礼を受信箱に保存し、書き手の通知と送信履歴に即時反映する', async () => {
  const { today } = await store.state();
  const notices = await withActor('suzuki', store.notifications);
  const received = async () =>
    (await store.inbox()).delivered.find(
      (item) => item.id === input.feedbackId,
    );
  expect((await received())?.thanks).toBeNull();
  const reply = await store.createThanks(input);
  expect(reply).toEqual({ body: 'ありがとうございます。', createdDate: today });
  expect((await received())?.thanks).toEqual(reply);
  await withActor('suzuki', async () => {
    expect(await store.notifications()).toEqual([
      {
        id: expect.any(String),
        type: 'thanks',
        text: '自分さんから、届いた手紙へのお礼が届きました。',
        date: today,
        read: false,
      },
      ...notices,
    ]);
    const sent = (await store.sentFeedback()).find(
      (item) => item.id === input.feedbackId,
    );
    expect(sent?.thanks).toEqual({
      ...reply,
      fromUser: { id: 'me', name: '自分' },
    });
  });
});

it.each([
  ['feedback-5', 400, '届いた手紙にだけお礼を送れます。'],
  ['feedback-4', 404, '対象の手紙が見つかりません。'],
  ['feedback-12', 404, '対象の手紙が見つかりません。'],
])(
  '封印中・他人宛・他テナントの手紙 %s に返信できない',
  async (feedbackId, status, message) => {
    await expect(
      store.createThanks({ ...input, feedbackId }),
    ).rejects.toMatchObject({ status, message });
  },
);

it('同じ手紙への二度目のお礼は通知を増やさない', async () => {
  await store.createThanks(input);
  const notices = await withActor('suzuki', store.notifications);
  await expect(store.createThanks(input)).rejects.toMatchObject({
    status: 400,
    message: 'この手紙にはお礼を送済みです。',
  });
  expect(await withActor('suzuki', store.notifications)).toEqual(notices);
});

it('空の本文と201文字は拒否し、200文字は保存する', async () => {
  const body = '🌱'.repeat(200);
  for (const invalid of ['', '  ', body + '字']) {
    await expect(
      store.createThanks({ ...input, body: invalid }),
    ).rejects.toMatchObject({
      status: 400,
      message: 'お礼は1文字以上200文字以内で入力してください。',
    });
  }
  expect((await store.createThanks({ ...input, body })).body).toBe(body);
});
