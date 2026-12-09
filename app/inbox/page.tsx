'use client';

import type { InboxView } from '../../lib/types';
import { api, Chip, Data, Heading, useWorkspace } from '../workspace';

const load = () => api<InboxView>('inbox');
export default function InboxPage() {
  const { run, busy } = useWorkspace();
  return (
    <>
      <Heading index="03　INBOX" title="受信箱">
        あなたに届いた手紙を、新しい順に。
      </Heading>
      <Data load={load}>
        {(inbox) => (
          <>
            {inbox.sealedCount > 0 && (
              <div className="sealed delivery">
                <span className="envelope" aria-hidden="true" />
                <div>
                  <strong>開封日まで封印中</strong>
                  <p>
                    {inbox.nextOpenDate} に {inbox.sealedCount} 件が届く予定です
                  </p>
                </div>
              </div>
            )}
            <h2 className="section-title">配送済みの手紙</h2>
            <div className="letters">
              {!inbox.delivered.length && (
                <p className="panel">まだ届いた手紙はありません。</p>
              )}
              {inbox.delivered.map((item) => (
                <article key={item.id} className="panel letter">
                  <div className="row">
                    <h3>{item.fromUser.name} さんより</h3>
                    <Chip category={item.category} />
                  </div>
                  <p className="body-text">{item.body}</p>
                  <footer>
                    <span>書いた日：{item.createdDate}</span>
                    {item.thanks ? (
                      <span className="body-text">
                        お礼を送りました：{item.thanks.body}
                      </span>
                    ) : (
                      <form
                        className="actions"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const body = new FormData(event.currentTarget).get(
                            'body',
                          );
                          void run(
                            () =>
                              api('thanks', 'POST', {
                                feedbackId: item.id,
                                body,
                              }),
                            'お礼を送りました。',
                          );
                        }}
                      >
                        <input
                          name="body"
                          aria-label={`${item.fromUser.name} さんへのお礼`}
                          placeholder="お礼（200文字以内）"
                          required
                          disabled={busy}
                        />
                        <button type="submit" disabled={busy}>
                          お礼を送る
                        </button>
                      </form>
                    )}
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
      </Data>
    </>
  );
}
