'use client';

import type { InboxView } from '../../lib/types';
import { api, Chip, Data, Heading } from '../workspace';

const load = () => api<InboxView>('inbox');
export default function InboxPage() {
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
                  <footer>書いた日：{item.createdDate}</footer>
                </article>
              ))}
            </div>
          </>
        )}
      </Data>
    </>
  );
}
