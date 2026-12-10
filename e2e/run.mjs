import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const host = '127.0.0.1';

async function freePort() {
  const socket = createServer();
  socket.listen(0, host);
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

async function waitForServer(server, url) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    assert(
      server.exitCode === null && !server.signalCode,
      '開発サーバーが終了しました',
    );
    const response = await fetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
    if (response?.ok) return;
    await delay(300);
  }
  throw new Error(`開発サーバーの起動待ちがタイムアウトしました: ${url}`);
}

function signalGroup(pid, signal) {
  try {
    return process.kill(-pid, signal);
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

async function stopServer(pid) {
  if (!pid || !signalGroup(pid, 'SIGTERM')) return;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && signalGroup(pid, 0)) await delay(100);
  signalGroup(pid, 'SIGKILL');
}

const button = (scope, name) =>
  scope.getByRole('button', { name, exact: true });
async function login(page) {
  await button(page.getByRole('banner'), 'ログイン').click();
  const dialog = page.getByRole('dialog');
  await button(dialog, 'Google').click();
  await dialog.getByLabel('シードユーザー').selectOption({ label: '自分' });
  await button(dialog, 'ログインする').click();
  await page.getByRole('banner').getByText('自分', { exact: true }).waitFor();
}

async function scenario(page, url, step) {
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation');
  const go = (name) => nav.getByRole('link', { name, exact: true }).click();
  const body = '見積もりの前提を共有してくれたので、計画を一緒に見直せました。';
  const sealed = [
    'コードレビューが速くて的確です。',
    '顧客の声をもう少し頻繁に共有してもらえると',
  ];
  let openDate;
  async function capture(name) {
    if (!process.env.PEERPOST_SCREENSHOT_DIR) return;
    await mkdir(process.env.PEERPOST_SCREENSHOT_DIR, { recursive: true });
    await page.screenshot({
      path: join(process.env.PEERPOST_SCREENSHOT_DIR, `${name}.png`),
      fullPage: true,
    });
  }
  await step('login', async () => {
    await page.goto(url);
    await main.getByText('届くまでの流れ').waitFor();
    await capture('welcome');
    await login(page);
    await main.getByLabel('宛先').waitFor();
    assert.equal(
      await main
        .getByLabel('宛先')
        .getByRole('option', { name: '自分', exact: true })
        .count(),
      0,
    );
    await capture('write');
  });
  await step('write', async () => {
    await main.getByLabel('宛先').selectOption({ label: '佐藤 葵' });
    await button(main, '伸びしろ').click();
    await main.getByLabel('本文').fill(body);
    await button(main, '封印して送る').click();
    await page
      .getByText('フィードバックを封印しました。', { exact: true })
      .first()
      .waitFor();
    await go('書いたもの');
    const letter = main.getByRole('article').filter({ hasText: body });
    await letter.getByText('封印中', { exact: true }).waitFor();
    await letter.getByText('佐藤 葵 さんへ').waitFor();
    await letter.getByText('伸びしろ', { exact: true }).waitFor();
    await capture('sent');
  });
  await step('delete', async () => {
    const letter = main.getByRole('article').filter({ hasText: body });
    page.once('dialog', (dialog) => dialog.accept());
    await button(letter, '削除').click();
    await main.getByText('田中 蓮 さんへ').waitFor();
    await letter.waitFor({ state: 'detached' });
    await go('受信箱');
    await go('書いたもの');
    await main.getByText('田中 蓮 さんへ').waitFor();
    assert.equal(await letter.count(), 0);
  });
  await step('sealed-inbox', async () => {
    await go('受信箱');
    const card = main.getByText(/に 2 件が届く予定です/);
    openDate = (await card.innerText()).slice(0, 10);
    for (const hidden of [...sealed, '高橋 颯', '伊藤 凛'])
      assert.equal(await main.getByText(hidden, { exact: false }).count(), 0);
    assert.equal(await main.getByRole('article').count(), 3);
    await capture('inbox-sealed');
  });
  await step('delivery', async () => {
    await button(page, '開封日まで進める').click();
    await page
      .getByRole('complementary', { name: 'デモ操作' })
      .getByText(openDate, { exact: true })
      .waitFor();
    if (await button(page.getByRole('banner'), 'ログイン').isVisible())
      await login(page);
    for (const message of sealed)
      await main.getByText(message, { exact: false }).waitFor();
    assert.equal(await main.getByRole('article').count(), 5);
    assert.equal(await main.getByText('開封日まで封印中').count(), 0);
    await capture('inbox-delivered');
  });
  await step('analytics', async () => {
    await go('アナリティクス');
    await main.getByRole('heading', { name: '株式会社アクメ' }).waitFor();
    const memberTable = main.getByRole('table').filter({
      has: page.getByRole('columnheader', { name: 'メンバー', exact: true }),
    });
    assert.equal(await memberTable.locator('tbody tr').count(), 6);
    assert.equal(await main.getByRole('definition').first().innerText(), '11');
    assert.doesNotMatch(await main.innerText(), /ベータワークス|山田 健/);
    await button(main, '保存').waitFor();
    await capture('analytics');
  });
  await step('notifications', async () => {
    await nav.getByRole('link', { name: /^通知/ }).click();
    await main
      .getByText('フィードバックが2件届きました。受信箱で読めます。')
      .waitFor();
    await nav.getByRole('link', { name: '通知', exact: true }).waitFor();
    await capture('notifications');
  });
}

const port = process.env.PEERPOST_E2E_PORT ?? (await freePort());
const url = `http://${host}:${port}`;
const dataDir = await mkdtemp(join(tmpdir(), 'peerpost-e2e-'));
let server, browser;
const interrupt = () => {
  if (server?.pid) signalGroup(server.pid, 'SIGTERM');
  process.exitCode = 1;
};
try {
  server = spawn(
    'npm',
    ['run', 'dev', '--', '--hostname', host, '--port', String(port)],
    {
      env: { ...process.env, PEERPOST_DATA_DIR: dataDir },
      stdio: 'inherit',
      detached: true,
    },
  );
  await once(server, 'spawn');
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  await waitForServer(server, url);
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  // 開発サーバーの初回コンパイルが遅い環境でも耐えるよう長めに取る
  page.setDefaultTimeout(120_000);
  await scenario(page, url, async (name, run) => {
    console.log(`E2E: ${name}`);
    try {
      await run();
    } catch (error) {
      await mkdir('e2e/failures', { recursive: true });
      const path = `e2e/failures/${name}-${Date.now()}.png`;
      try {
        await page.screenshot({ path, fullPage: true, timeout: 10_000 });
        console.error(`スクリーンショット: ${path}`);
      } catch (captureError) {
        console.error('スクリーンショットを保存できませんでした', captureError);
      }
      throw error;
    }
  });
} finally {
  try {
    await browser?.close();
  } finally {
    await stopServer(server?.pid);
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
    await rm(dataDir, { recursive: true, force: true });
  }
}
