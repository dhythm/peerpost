import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

async function advanceToOpenDate() {
  const { today, tenant } = await store.state();
  const openDate = tenant!.openDate;
  await store.advance((Date.parse(openDate) - Date.parse(today)) / 86400000);
  return openDate;
}

it('自分に届いた手紙を期間・カテゴリ別に集計し、書いた日の新しい順で返す', async () => {
  const { periods } = await withActor('me', store.review);
  expect(periods).toHaveLength(1);
  expect(periods[0]).toMatchObject({ totalCount: 3, senderCount: 3 });
  expect(periods[0].strength.map((item) => item.fromUser.id)).toEqual([
    'suzuki',
    'sato',
  ]);
  expect(periods[0].growth.map((item) => item.fromUser.id)).toEqual(['tanaka']);
});

it('封印中の手紙の本文を開示しない', async () => {
  const json = JSON.stringify(await withActor('me', store.review));
  expect(json).not.toContain('コードレビューが速くて的確です');
  expect(json).not.toContain('顧客の声をもう少し頻繁に');
});

it('開封日当日に新しい期間を先頭に追加し、同じ差出人は一人と数える', async () => {
  const before = await withActor('me', store.review);
  await withActor('ito', () =>
    store.createFeedback({
      toUserId: 'me',
      category: 'strength',
      body: 'ありがとう',
    }),
  );
  const openDate = await advanceToOpenDate();
  const { periods } = await withActor('me', store.review);
  expect(periods).toHaveLength(2);
  expect(periods[0]).toMatchObject({ openDate, totalCount: 3, senderCount: 2 });
  expect(periods[1]).toEqual(before.periods[0]);
});

it('山田のレポートには acme の手紙が含まれない', async () => {
  expect(await withActor('yamada', store.review)).toEqual({ periods: [] });
  await advanceToOpenDate();
  const { periods } = await withActor('yamada', store.review);
  expect(periods).toMatchObject([
    { totalCount: 1, strength: [], growth: [{ fromUser: { id: 'nakamura' } }] },
  ]);
});
