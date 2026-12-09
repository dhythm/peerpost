import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('管理者には封印中を含む関係と、配送済みの受取参加率を返す', async () => {
  const report = await withActor('me', store.relations);
  expect(report.matrix).toContainEqual({
    fromUserId: 'me',
    toUserId: 'sato',
    strength: 1,
    growth: 0,
    total: 1,
  });
  expect(report.participation).toMatchObject({
    memberCount: 6,
    writers: 6,
    writersRate: 100,
    receivers: 2,
    receiversRate: 33.3,
    silent: [],
  });
  expect(JSON.stringify(report)).not.toMatch(
    /"body"|プロジェクトの遅延リスク|顧客インタビューの段取り|ベータワークス|山田 健|中村 美咲|小林 翔|加藤 結/,
  );
});

it('一般メンバーは関係の集計を取得できない', async () => {
  await expect(withActor('tanaka', store.relations)).rejects.toMatchObject({
    status: 403,
    message: '関係の集計は管理者だけが確認できます。',
  });
});

it('ベータの未送信者と一方通行のペアを自テナント内だけで集計する', async () => {
  const { matrix, participation } = await withActor('yamada', store.relations);
  expect(participation.silent).toEqual([{ id: 'kato', name: '加藤 結' }]);
  expect(participation.oneWay).toEqual([
    {
      fromUser: { id: 'kobayashi', name: '小林 翔' },
      toUser: { id: 'kato', name: '加藤 結' },
    },
  ]);
  expect(
    matrix
      .map(({ fromUserId, toUserId }) => `${fromUserId}→${toUserId}`)
      .sort(),
  ).toEqual(['kobayashi→kato', 'nakamura→yamada', 'yamada→nakamura']);
});
