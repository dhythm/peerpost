import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('マネージャーには自テナントの件数・比率だけを返す', async () => {
  const report = await withActor('sato', store.managerSummary);
  const analytics = await withActor('sato', store.analytics);
  expect(report.totals).toEqual(analytics.totals);
  expect(report.members).toEqual(analytics.members);
  expect(report.totals.feedbackTotal).toBe(11);
  expect(report.categoryRatio).toEqual({ strength: 63.6, growth: 36.4 });
  expect(report.participation).toEqual({
    memberCount: 6,
    writers: 6,
    writersRate: 100,
    receivers: 2,
    receiversRate: 33.3,
  });
  expect(JSON.stringify(report)).not.toMatch(
    /"matrix"|"body"|プロジェクトの遅延リスク|顧客インタビューの段取り|ベータワークス|山田 健|中村 美咲|小林 翔|加藤 結/,
  );
});

it('一般メンバーには403を返し、管理者には集計を返す', async () => {
  await expect(withActor('tanaka', store.managerSummary)).rejects.toMatchObject(
    {
      status: 403,
      message: 'マネージャー向け集計はマネージャーと管理者だけが確認できます。',
    },
  );
  expect(
    (await withActor('me', store.managerSummary)).totals.feedbackTotal,
  ).toBe(11);
});

it('ベータのマネージャーにはベータの手紙とメンバーだけを集計する', async () => {
  const report = await withActor('nakamura', store.managerSummary);
  expect(report.tenant.id).toBe('beta');
  expect(report.totals.feedbackTotal).toBe(3);
  expect(report.members.map(({ user }) => user.id)).toEqual([
    'yamada',
    'nakamura',
    'kobayashi',
    'kato',
  ]);
});

it('状態にログイン中のロールを含める', async () => {
  expect((await withActor(null, store.state)).role).toBeNull();
  expect((await withActor('me', store.state)).role).toBe('admin');
  expect((await withActor('sato', store.state)).role).toBe('manager');
});
