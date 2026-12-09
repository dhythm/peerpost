'use client';

import { useCallback } from 'react';
import type { NotificationView } from '../../lib/types';
import { api, Data, Heading, useWorkspace } from '../workspace';

export default function NotificationsPage() {
  const { clearUnread } = useWorkspace();
  const load = useCallback(async () => {
    const items = await api<NotificationView[]>('notifications');
    await api('notifications/read', 'POST');
    clearUnread();
    return items;
  }, [clearUnread]);
  return (
    <>
      <Heading index="05　NOTICES" title="通知">
        手紙の到着や、書くきっかけをお知らせします。
      </Heading>
      <Data load={load}>
        {(items) =>
          items.length ? (
            <ul className="panel notices">
              {items.map((item) => (
                <li key={item.id}>
                  <time>{item.date}</time>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel">通知はまだありません。</p>
          )
        }
      </Data>
    </>
  );
}
