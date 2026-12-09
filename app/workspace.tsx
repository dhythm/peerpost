'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { FeedbackCategory, StateView } from '../lib/types';

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    cache: 'no-store',
    ...(body === undefined
      ? {}
      : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '通信に失敗しました。');
  return data;
}

export const Workspace = createContext<{
  state: StateView;
  version: number;
  login: () => void;
  busy: boolean;
  run: (operation: () => Promise<unknown>, message: string) => Promise<boolean>;
  clearUnread: () => void;
} | null>(null);
export function useWorkspace() {
  const value = useContext(Workspace);
  if (!value) throw new Error('Workspace is required');
  return value;
}

export function Data<T>({
  load,
  children,
}: {
  load: () => Promise<T>;
  children: (value: T) => ReactNode;
}) {
  const [result, setResult] = useState<{ value: T } | { error: string } | null>(
    null,
  );
  useEffect(() => {
    let active = true;
    load().then(
      (value) => {
        if (active) setResult({ value });
      },
      (error) => {
        if (active) setResult({ error: error.message });
      },
    );
    return () => {
      active = false;
    };
  }, [load]);
  if (!result) return <p role="status">読み込み中…</p>;
  if ('error' in result) return <p role="alert">{result.error}</p>;
  return children(result.value);
}

export function Heading({
  index,
  title,
  children,
}: {
  index: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="heading">
      <span className="eyebrow">PEERPOST JOURNAL　/　{index}</span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
export const categories = { strength: '強み', growth: '伸びしろ' };
export function Chip({ category }: { category: FeedbackCategory }) {
  return <span className={`chip ${category}`}>{categories[category]}</span>;
}
