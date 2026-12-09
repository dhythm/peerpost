import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

async function nudges(userId: string) {
  const notifications = await withActor(userId, store.notifications);
  return notifications.filter((item) => item.type === 'nudge');
}

beforeEach(async () => {
  await store.reset();
});

it('未着手のメンバーだけに、手紙の本文を含まない固定文を送る', async () => {
  await store.advance(7);
  const notices = await nudges('kato');
  expect(notices).toHaveLength(1);
  expect(notices[0].text).toBe(
    '最近、誰のいいところを見ましたか？ 小さな気づきを書き留めておきましょう。',
  );
  expect(notices[0].text).not.toContain('資料の見せ方が分かりやすく');
  expect(await nudges('me')).toHaveLength(0);
});

it('前回の通知から6日では再送せず、7日後に再送する', async () => {
  await store.advance(7);
  await store.advance(6);
  expect(await nudges('kato')).toHaveLength(1);
  await store.advance(1);
  expect(await nudges('kato')).toHaveLength(2);
});

it('1件でも手紙を書いた後は通知を増やさない', async () => {
  await store.advance(7);
  await store.advance(7);
  expect(await nudges('kato')).toHaveLength(2);
  await withActor('kato', () =>
    store.createFeedback({
      toUserId: 'yamada',
      category: 'strength',
      body: '商談前の相談に乗ってくれて助かりました。',
    }),
  );
  await store.advance(7);
  expect(await nudges('kato')).toHaveLength(2);
});
