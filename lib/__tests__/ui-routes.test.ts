import { expect, it } from 'vitest';
import { POST as login } from '../../app/api/auth/login/route';
import { GET as inbox } from '../../app/api/inbox/route';
import { GET as sent, POST as write } from '../../app/api/feedback/route';
import { DELETE as remove } from '../../app/api/feedback/[id]/route';
import { POST as advance } from '../../app/api/demo/advance/route';
import { POST as setDate } from '../../app/api/settings/open-date/route';
import { GET as state } from '../../app/api/state/route';
import { POST as read } from '../../app/api/notifications/read/route';
import { GET as analytics } from '../../app/api/analytics/route';

it('UI の各操作をセッション Cookie を介して配送と既読までつなぐ', async () => {
  const request = (cookie = '', body?: unknown) =>
    new Request('http://peerpost.test', {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie },
      body: JSON.stringify(body),
    });
  async function signIn(name: string) {
    const response = await login(request('', { provider: 'google', name }));
    expect(response.status).toBe(200);
    return response.headers.get('set-cookie')!.split(';')[0];
  }
  const sender = await signIn('自分');
  const receiver = await signIn('佐藤 葵');
  const { today } = await (await state(request(sender))).json();
  const openDate = new Date(Date.parse(today) + 86400000)
    .toISOString()
    .slice(0, 10);
  expect((await setDate(request(sender, { openDate }))).status).toBe(200);
  const input = {
    toUserId: 'sato',
    category: 'strength',
    body: '仕様を確認してくれてありがとう。',
  };
  const letter = await (await write(request(sender, input))).json();
  expect(letter).toMatchObject({ openDate, status: 'sealed' });
  const extra = await (await write(request(sender, input))).json();
  expect(
    (
      await remove(request(sender), {
        params: Promise.resolve({ id: extra.id }),
      })
    ).status,
  ).toBe(200);
  const outbox = await (await sent(request(sender))).json();
  expect(outbox).toContainEqual(letter);
  expect(outbox).not.toContainEqual(extra);
  const before = await (await inbox(request(receiver))).json();
  expect(before.sealedCount).toBeGreaterThan(0);
  expect(JSON.stringify(before)).not.toContain(input.body);
  expect((await advance(request(sender, { days: 1 }))).status).toBe(200);
  const after = await (await inbox(request(receiver))).json();
  expect(after.delivered).toContainEqual(
    expect.objectContaining({
      id: letter.id,
      body: input.body,
      fromUser: { id: 'me', name: '自分' },
    }),
  );
  expect(
    (await (await state(request(receiver))).json()).unread,
  ).toBeGreaterThan(0);
  expect((await read(request(receiver, {}))).status).toBe(200);
  expect((await (await state(request(receiver))).json()).unread).toBe(0);
  const report = await (await analytics(request(receiver))).json();
  expect(report.tenant.name).toBe('株式会社アクメ');
  expect(report.totals.memberCount).toBe(6);
  expect(JSON.stringify(report)).not.toMatch(/ベータワークス|山田 健/);
});
