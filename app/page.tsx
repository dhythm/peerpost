'use client';

import Link from 'next/link';
import { useState } from 'react';
import type {
  FeedbackCategory,
  InboxView,
  MemberView,
  SentFeedbackView,
} from '../lib/types';
import { nextOpenDate } from '../lib/open-date';
import { writingTemplates } from '../lib/templates';
import { api, categories, Data, Heading, useWorkspace } from './workspace';

const steps = [
  [
    '書き留める',
    '同じチームの相手を選び、強みや伸びしろを具体的な言葉にします。',
  ],
  [
    '開封日を待つ',
    '手紙は封筒の中へ。届く日まで、相手には差出人も内容も見えません。',
  ],
  [
    '読み返す',
    '開封日に、差出人の名前とともに届きます。次の対話に役立てましょう。',
  ],
];
const load = () =>
  Promise.all([
    api<MemberView[]>('members'),
    api<InboxView>('inbox'),
    api<SentFeedbackView[]>('feedback'),
  ]);

export default function WritePage() {
  const { state, login, busy, run } = useWorkspace();
  const [category, setCategory] = useState<FeedbackCategory>('strength');
  const [body, setBody] = useState('');
  const template = writingTemplates[category];
  if (!state.me)
    return (
      <>
        <section className="welcome panel">
          <div>
            <span className="eyebrow">PEERPOST　/　TEAM LETTERS</span>
            <h1>
              今日の気づきを、
              <br />
              未来の同僚へ。
            </h1>
            <p>
              peerpost は、タイムカプセル型のピアレビュー。
              <br />
              一緒に働く中で見つけた強みや伸びしろを、記名の手紙にして開封日に届けます。
            </p>
            <button className="primary" onClick={login}>
              ログインして書く
            </button>
          </div>
          <div className="stationery" aria-hidden="true">
            <span className="stamp">P</span>
            <span className="address">チームのあなたへ</span>
            <span className="postmark">PEERPOST　/　CORRESPONDENCE</span>
          </div>
        </section>
        <h2 className="section-title">届くまでの流れ</h2>
        <div className="steps">
          {steps.map(([title, copy], index) => (
            <article className="panel" key={title}>
              <span className="eyebrow">STEP　0{index + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </>
    );
  const openDate =
    state.tenant && state.tenant.openDate > state.today
      ? state.tenant.openDate
      : nextOpenDate(state.today);
  return (
    <>
      <Heading index="01　COMPOSE" title="フィードバックを書く">
        一緒に働く中で気づいたことを、同僚への手紙に。
      </Heading>
      <Data load={load}>
        {([members, inbox, sent]) => (
          <div className="columns">
            <form
              className="panel letter-form"
              onSubmit={(event) => {
                event.preventDefault();
                const toUserId = new FormData(event.currentTarget).get(
                  'toUserId',
                );
                void run(
                  () => api('feedback', 'POST', { toUserId, category, body }),
                  'フィードバックを封印しました。',
                );
              }}
            >
              <h2>新しい手紙</h2>
              <label>
                宛先
                <select name="toUserId" defaultValue="" required>
                  <option value="" disabled>
                    メンバーを選択
                  </option>
                  {members
                    .filter((member) => !member.isMe)
                    .map((member) => (
                      <option value={member.id} key={member.id}>
                        {member.name}
                      </option>
                    ))}
                </select>
              </label>
              <fieldset>
                <legend>カテゴリ</legend>
                <div className="actions">
                  {(['strength', 'growth'] as const).map((value) => (
                    <button
                      className={value}
                      key={value}
                      type="button"
                      aria-pressed={category === value}
                      onClick={() => setCategory(value)}
                    >
                      {categories[value]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <section className="template-guide">
                <h3>書き方の型（事実 → 影響 → 期待）</h3>
                <ol>
                  {template.steps.map(({ label, hint }) => (
                    <li key={label}>
                      <strong>{label}</strong>：{hint}
                    </li>
                  ))}
                </ol>
                <h4>例文</h4>
                <ul>
                  {template.examples.map((example) => (
                    <li key={example}>{example}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    setBody((current) =>
                      current
                        ? `${current}\n\n${template.skeleton}`
                        : template.skeleton,
                    )
                  }
                >
                  型を本文に入れる
                </button>
              </section>
              <label>
                本文
                <textarea
                  required
                  rows={6}
                  placeholder="心に残った場面や行動を、具体的に書いてみましょう。"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                />
              </label>
              <small>{Array.from(body).length} / 1000 文字</small>
              <p className="sealed">
                このフィードバックは {openDate} に届きます
              </p>
              <button
                className="primary"
                disabled={
                  busy || !body.trim() || Array.from(body.trim()).length > 1000
                }
              >
                封印して送る
              </button>
            </form>
            <aside className="panel summary">
              <span className="eyebrow">MY LETTERS</span>
              <h2>自分の状況</h2>
              <dl>
                <dt>封印中の受信件数</dt>
                <dd>{inbox.sealedCount} 件</dd>
                <dt>次回開封日</dt>
                <dd>{inbox.nextOpenDate ?? openDate}</dd>
                <dt>書いた件数</dt>
                <dd>{sent.length} 件</dd>
                <dt>今期まだ書いていない同僚</dt>
                <dd>
                  {members
                    .filter(
                      (member) =>
                        !member.isMe &&
                        !sent.some(
                          (letter) =>
                            letter.toUser.id === member.id &&
                            letter.openDate === openDate,
                        ),
                    )
                    .map((member) => member.name)
                    .join('、') || '全員に書けています'}
                </dd>
              </dl>
              <Link href="/sent">書いたものを見る →</Link>
            </aside>
          </div>
        )}
      </Data>
    </>
  );
}
