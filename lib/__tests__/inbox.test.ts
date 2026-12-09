import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('配送済みだけに送信者名・本文があり、封印中は件数と日付だけ', async () => {
  const inbox = await withActor('me', store.inbox);
  expect(Object.keys(inbox).sort()).toEqual([
    'delivered',
    'nextOpenDate',
    'sealedCount',
  ]);
  expect(inbox.sealedCount).toBe(2);
  expect(inbox.nextOpenDate).toBe((await store.me()).tenant?.openDate);
  expect(inbox.delivered.map((item) => item.fromUser.name)).toEqual([
    '鈴木 咲',
    '田中 蓮',
    '佐藤 葵',
  ]);
  for (const item of inbox.delivered)
    expect(item.body.length).toBeGreaterThan(0);
  for (const hidden of [
    '高橋 颯',
    '伊藤 凛',
    'takahashi',
    'コードレビューが速くて的確です',
    '顧客の声をもう少し頻繁に',
  ])
    expect(JSON.stringify(inbox)).not.toContain(hidden);
});

it('開封日当日にまとめて通知し、翌日以降も重複しない', async () => {
  const { today, tenant } = await store.state();
  const openDate = tenant!.openDate;
  const before = await store.notifications();
  await store.advance((Date.parse(openDate) - Date.parse(today)) / 86400000);
  const inbox = await store.inbox();
  expect(inbox).toMatchObject({ sealedCount: 0, nextOpenDate: null });
  expect(inbox.delivered).toHaveLength(5);
  expect(inbox.delivered.slice(0, 2).map((item) => item.fromUser.id)).toEqual([
    'ito',
    'takahashi',
  ]);
  const notifications = await store.notifications();
  expect(notifications).toHaveLength(before.length + 1);
  expect(notifications[0]).toMatchObject({
    date: openDate,
    read: false,
    text: 'フィードバックが2件届きました。受信箱で読めます。',
  });
  await store.advance(1);
  expect(await store.notifications()).toEqual(notifications);
  await store.markNotificationsRead();
  expect((await store.state()).unread).toBe(0);
  expect((await withActor('ito', store.state)).unread).toBe(1);
});
