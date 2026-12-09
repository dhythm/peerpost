import { beforeEach, expect, it } from 'vitest';
import { withActor } from '../auth';
import store from '../store';

beforeEach(async () => {
  await store.reset();
});

it('同一アカウントでもセッションは個別に失効する', async () => {
  const first = await store.signIn({ provider: 'line', name: ' 新人 ' });
  const second = await store.signIn({ provider: 'line', name: '新人' });
  expect(second.user).toEqual(first.user);
  expect(second.token).not.toBe(first.token);
  await store.signOut(first.token);
  expect(await store.sessionUser(first.token)).toBeNull();
  expect(await store.sessionUser(second.token)).toBe(first.user.id);
  expect(await withActor(first.user.id, store.me)).toMatchObject({
    tenant: { id: 'acme' },
    role: 'member',
  });
  await store.reset();
  expect(await store.sessionUser(second.token)).toBeNull();
});

it('シードユーザーに紐付け、30日後に失効する', async () => {
  const { token, user } = await store.signIn({
    provider: 'google',
    name: '自分',
  });
  expect(user.id).toBe('me');
  await store.advance(30);
  expect(await store.sessionUser(token)).toBe('me');
  await store.advance(1);
  expect(await store.sessionUser(token)).toBeNull();
});

it('プロバイダと表示名を検証する', async () => {
  for (const input of [
    { provider: 'other', name: '新人' },
    { provider: 'line', name: '  ' },
    { provider: 'google', name: 'あ'.repeat(21) },
  ])
    await expect(store.signIn(input)).rejects.toMatchObject({ status: 400 });
});

it('未ログインは個人情報を取得できず、デモ時計は進められる', async () => {
  await withActor(null, async () => {
    expect(await store.state()).toMatchObject({
      me: null,
      tenant: null,
      unread: 0,
    });
    expect(await store.me()).toEqual({ user: null, tenant: null, role: null });
    for (const op of [
      store.members,
      store.sentFeedback,
      store.inbox,
      store.analytics,
      store.notifications,
      store.markNotificationsRead,
    ])
      await expect(op()).rejects.toMatchObject({ status: 401 });
    await expect(store.advance(1)).resolves.toHaveProperty('today');
    for (const days of [0, 401, 1.5, '2'])
      await expect(store.advance(days)).rejects.toMatchObject({ status: 400 });
  });
});
