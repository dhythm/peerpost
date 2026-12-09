'use client';

import type { BonusSummaryView, InboxView } from '../../lib/types';
import { api, Chip, Data, Heading, useWorkspace } from '../workspace';

const load = () =>
  Promise.all([api<InboxView>('inbox'), api<BonusSummaryView>('bonus')]);
export default function InboxPage() {
  const { run, busy } = useWorkspace();
  return (
    <>
      <Heading index="03　INBOX" title="受信箱">
        あなたに届いた手紙を、新しい順に。
      </Heading>
      <Data load={load}>
        {([inbox, bonusSummary]) => (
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
                    {item.category === 'strength' &&
                      (item.bonus ? (
                        <span>
                          ピアボーナス {item.bonus.points}pt を贈りました
                        </span>
                      ) : (
                        <fieldset>
                          <legend>ピアボーナスを贈る</legend>
                          <div className="actions">
                            {[10, 30, 50].map((points) => (
                              <button
                                key={points}
                                type="button"
                                disabled={busy || points > item.bonusRemaining}
                                onClick={() =>
                                  void run(
                                    () =>
                                      api('bonus', 'POST', {
                                        feedbackId: item.id,
                                        points,
                                      }),
                                    'ピアボーナスを贈りました。',
                                  )
                                }
                              >
                                {points}pt
                              </button>
                            ))}
                            <span>
                              この開封分の残り {item.bonusRemaining}pt
                            </span>
                          </div>
                        </fieldset>
                      ))}
                  </footer>
                </article>
              ))}
            </div>
            <section className="panel">
              <h2>ピアボーナス</h2>
              <p>
                受け取った合計：{bonusSummary.receivedTotal}pt ／ 贈った合計：
                {bonusSummary.grantedTotal}pt
              </p>
              <h3>受け取った履歴</h3>
              {bonusSummary.received.length ? (
                <ul className="notices">
                  {bonusSummary.received.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.user.name} さんから {item.points}pt
                      </span>
                      <time dateTime={item.createdDate}>
                        {item.createdDate}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>まだ受け取ったピアボーナスはありません。</p>
              )}
              <p>
                ピアボーナスは福利厚生との連携を想定したモックです。ポイントは記録のみで、実際の支払い・換金は行われません。
              </p>
            </section>
          </>
        )}
      </Data>
    </>
  );
}
