import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withActor } from '../auth';
import { closeDatabase } from '../database';
import store from '../store';

let directory: string;
beforeEach(async () => {
  await closeDatabase();
  directory = await mkdtemp(join(tmpdir(), 'peerpost-'));
  vi.stubEnv('PEERPOST_DATA_DIR', directory);
  const legacy = new PGlite(directory);
  try {
    await legacy.exec(`
      CREATE TABLE users (id text PRIMARY KEY, position integer, name text, bio text);
      INSERT INTO users VALUES ('legacy', 0, '旧ユーザー', '');
      CREATE TABLE sessions (token text PRIMARY KEY, position integer, "userId" text, "expiresAt" text, "createdAt" text);
      INSERT INTO sessions VALUES ('old-token', 0, 'me', '2099-01-01', '2025-01-01');
    `);
  } finally {
    await legacy.close();
  }
  expect(await store.sessionUser('old-token')).toBeNull();
  expect((await store.users()).users).toHaveLength(10);
  await store.reset();
});
afterEach(async () => {
  await closeDatabase();
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

it('再接続後も投稿と時計が残り、リセットで初期状態に戻る', async () => {
  const create = await withActor('kato', () =>
    store.createFeedback({
      toUserId: 'yamada',
      category: 'growth',
      body: '保存した本文',
    }),
  );
  const { today } = await store.advance(100);
  await closeDatabase();
  expect(await withActor('kato', store.sentFeedback)).toContainEqual({
    ...create,
    status: 'delivered',
  });
  expect(await store.state()).toMatchObject({ today });
  await store.reset();
  await closeDatabase();
  expect(await withActor('kato', store.sentFeedback)).toEqual([]);
  expect((await store.inbox()).sealedCount).toBe(2);
});
