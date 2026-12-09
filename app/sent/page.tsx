'use client';

import type { SentFeedbackView } from '../../lib/types';
import { api, Chip, Data, Heading, useWorkspace } from '../workspace';

const load = () => api<SentFeedbackView[]>('feedback');
export default function SentPage() {
  const { run, busy } = useWorkspace();
  return (
    <>
      <Heading index="02　OUTBOX" title="書いたもの">
        開封前の手紙は削除できます。本文は編集できません。
      </Heading>
      <Data load={load}>
        {(items) => (
          <div className="letters">
            {!items.length && (
              <p className="panel">まだ書いた手紙はありません。</p>
            )}
            {items.map((item) => (
              <article key={item.id} className="panel letter">
                <div className="row">
                  <h2>{item.toUser.name} さんへ</h2>
                  <Chip category={item.category} />
                </div>
                <p className="body-text">{item.body}</p>
                <footer>
                  <span>
                    {item.status === 'sealed' ? '封印中' : '配送済み'}
                  </span>
                  <span>書いた日：{item.createdDate}</span>
                  <span>開封日：{item.openDate}</span>
                  {item.thanks && (
                    <span className="body-text">
                      {item.thanks.fromUser.name} さんからのお礼：
                      {item.thanks.body}
                    </span>
                  )}
                  {item.status === 'sealed' && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `${item.toUser.name} さんへの手紙を削除しますか？ この操作は取り消せません。`,
                          )
                        )
                          void run(
                            () => api(`feedback/${item.id}`, 'DELETE'),
                            '手紙を削除しました。',
                          );
                      }}
                    >
                      削除
                    </button>
                  )}
                </footer>
              </article>
            ))}
          </div>
        )}
      </Data>
    </>
  );
}
