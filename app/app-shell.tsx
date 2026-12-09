'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { nextOpenDate } from '../lib/open-date';
import type { AuthProvider, StateView } from '../lib/types';
import { api, Workspace } from './workspace';

const pages = [
  ['/', '書く'],
  ['/sent', '書いたもの'],
  ['/inbox', '受信箱'],
  ['/review', 'ふりかえり'],
  ['/analytics', 'アナリティクス'],
  ['/manager', 'マネージャー'],
  ['/notifications', '通知'],
];
const demoNames = [
  '自分',
  '佐藤 葵',
  '田中 蓮',
  '鈴木 咲',
  '高橋 颯',
  '伊藤 凛',
  '山田 健',
  '中村 美咲',
  '小林 翔',
  '加藤 結',
];

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [provider, setProvider] = useState<AuthProvider>('google');
  const [name, setName] = useState('自分');
  const [state, setState] = useState<StateView | null>(null);
  const navPages = pages.filter(
    ([href]) =>
      href !== '/manager' ||
      state?.role === 'manager' ||
      state?.role === 'admin',
  );
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [initialError, setInitialError] = useState('');
  useEffect(() => {
    api<StateView>('state')
      .then(setState)
      .catch((error) => setInitialError(error.message));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const clearUnread = useCallback(
    () =>
      setState((previous) =>
        previous?.unread ? { ...previous, unread: 0 } : previous,
      ),
    [],
  );
  const login = () => {
    setNotice('');
    dialog.current?.showModal();
  };
  async function run(operation: () => Promise<unknown>, message: string) {
    if (busy) return false;
    setBusy(true);
    try {
      await operation();
      const next = await api<StateView>('state');
      setState(next);
      setVersion((value) => value + 1);
      setNotice(message);
      return true;
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : '操作に失敗しました。',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  const target = state && (state.tenant?.openDate ?? nextOpenDate(state.today));
  const days =
    target && state
      ? (Date.parse(target) - Date.parse(state.today)) / 86400000
      : 0;
  function advance(count: number) {
    void run(async () => {
      for (let remaining = count; remaining > 0; remaining -= 400)
        await api('demo/advance', 'POST', { days: Math.min(remaining, 400) });
    }, 'デモ時計を進めました。');
  }
  return (
    <>
      <header>
        <div className="mast wrap">
          <Link className="brand" href="/">
            <span className="envelope" aria-hidden="true" />
            peerpost
          </Link>
          <span className="tenant">
            {state?.tenant?.name ?? 'ピアレビューノート'}
          </span>
          <div className="account">
            {state?.me ? (
              <>
                <span>{state.me.name}</span>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => api('auth/logout', 'POST'),
                      'ログアウトしました。',
                    )
                  }
                >
                  ログアウト
                </button>
              </>
            ) : (
              <button onClick={login} disabled={!state}>
                ログイン
              </button>
            )}
          </div>
        </div>
        <nav aria-label="メインナビ">
          <div className="wrap tabs">
            {navPages.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? 'page' : undefined}
              >
                {label}
                {href === '/notifications' && !!state?.unread && (
                  <span className="badge" aria-label={`未読${state.unread}件`}>
                    {state.unread}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </nav>
      </header>
      {state ? (
        <Workspace.Provider
          value={{ state, version, login, run, busy, clearUnread }}
        >
          <main
            className="wrap"
            key={
              path === '/review' ? state.me?.id : `${state.me?.id}:${version}`
            }
          >
            {state.me || path === '/' ? (
              children
            ) : (
              <section className="panel">
                <h1>{pages.find(([href]) => href === path)?.[1]}</h1>
                <p>ログインするとチームのワークスペースが開きます。</p>
                <button className="primary" onClick={login}>
                  ログインする
                </button>
              </section>
            )}
          </main>
        </Workspace.Provider>
      ) : (
        <main className="wrap" role="status">
          {initialError || '読み込み中…'}
        </main>
      )}
      {state && (
        <aside className="demo wrap" aria-label="デモ操作">
          <div>
            <span className="eyebrow">DEMO CLOCK</span>
            <strong>
              デモ時計　<time>{state.today}</time>
            </strong>
          </div>
          <div className="actions">
            <button disabled={busy} onClick={() => advance(7)}>
              +7日
            </button>
            <button disabled={busy} onClick={() => advance(30)}>
              +30日
            </button>
            <button disabled={busy || days <= 0} onClick={() => advance(days)}>
              開封日まで進める
            </button>
            <button
              disabled={busy || !state.me}
              onClick={() => {
                if (
                  window.confirm(
                    'デモデータを初期状態に戻してログアウトしますか？',
                  )
                )
                  void run(
                    () => api('demo/reset', 'POST', {}),
                    'リセットしました。',
                  );
              }}
            >
              リセット
            </button>
          </div>
        </aside>
      )}
      <div role="status" className={notice ? 'toast' : undefined}>
        {notice}
      </div>
      <dialog ref={dialog} aria-labelledby="login-title">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (
              await run(
                () => api('auth/login', 'POST', { provider, name }),
                'ログインしました。',
              )
            )
              dialog.current?.close();
          }}
        >
          <div className="row">
            <h2 id="login-title">ログイン</h2>
            <button type="button" onClick={() => dialog.current?.close()}>
              閉じる
            </button>
          </div>
          <p>デモ用のログインです。外部アカウントとは連携しません。</p>
          <fieldset>
            <legend>プロバイダ</legend>
            <div className="actions">
              {(['line', 'google'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={provider === value}
                  onClick={() => setProvider(value)}
                >
                  {value === 'line' ? 'LINE' : 'Google'}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            シードユーザー
            <select
              value={demoNames.includes(name) ? name : ''}
              onChange={(event) => setName(event.target.value)}
            >
              <option value="">名前を入力する</option>
              {demoNames.map((member) => (
                <option key={member}>{member}</option>
              ))}
            </select>
          </label>
          <label>
            表示名
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button className="primary" disabled={busy || !name.trim()}>
            ログインする
          </button>
          <span role="status">{notice}</span>
        </form>
      </dialog>
    </>
  );
}
