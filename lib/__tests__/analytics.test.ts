import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('受信は開封済み、送信とテナント全体は封印中も含めて集計する', async () => {
  const { members, totals } = await withActor('me', store.analytics);
  expect(totals).toEqual({
    feedbackTotal: 11,
    strengthTotal: 7,
    growthTotal: 4,
    deliveredCount: 4,
    sealedCount: 7,
    memberCount: 6,
  });
  expect(members[0]).toEqual({
    user: { id: 'me', name: '自分' },
    role: 'admin',
    receivedStrength: 2,
    receivedGrowth: 1,
    receivedTotal: 3,
    sentTotal: 2,
  });
  expect(members.find((row) => row.user.id === 'ito')).toMatchObject({
    receivedStrength: 1,
    receivedGrowth: 0,
    sentTotal: 2,
  });
  await store.advance(100);
  expect((await store.analytics()).members[0]).toMatchObject({
    receivedStrength: 3,
    receivedGrowth: 2,
    receivedTotal: 5,
    sentTotal: 2,
  });
});
