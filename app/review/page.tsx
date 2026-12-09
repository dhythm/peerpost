'use client';

import { useState } from 'react';
import type { NextActionView, ReviewView } from '../../lib/types';
import {
  api,
  categories,
  Chip,
  Data,
  Heading,
  useWorkspace,
} from '../workspace';

const load = () =>
  Promise.all([api<ReviewView>('review'), api<NextActionView[]>('actions')]);

function ActionForm({
  initialText = '',
  submitLabel,
  onSave,
}: {
  initialText?: string;
  submitLabel: string;
  onSave: (text: string) => Promise<boolean>;
}) {
  const { busy } = useWorkspace();
  return (
    <form
      className="actions action-form"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void onSave(String(fields.get('text')));
      }}
    >
      <input
        name="text"
        aria-label="アクションの本文"
        placeholder="次に取り組むこと"
        defaultValue={initialText}
        required
      />
      <button type="submit" disabled={busy}>
        {submitLabel}
      </button>
    </form>
  );
}

function ActionItem({ action }: { action: NextActionView }) {
  const { busy, run } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const path = `actions/${action.id}`;
  return (
    <li>
      <label className="actions action-check">
        <input
          type="checkbox"
          checked={action.done}
          disabled={busy}
          onChange={(event) => {
            const done = event.target.checked;
            void run(
              () => api(path, 'PATCH', { done }),
              '完了状態を更新しました。',
            );
          }}
        />
        {action.done ? <s>{action.text}</s> : action.text}
      </label>
      <div className="actions">
        <small>
          {action.feedback.fromUser.name} さんより（{action.feedback.openDate}{' '}
          開封）
        </small>
        <button disabled={busy} onClick={() => setEditing(!editing)}>
          {editing ? 'キャンセル' : '編集'}
        </button>
        <button
          disabled={busy}
          onClick={() =>
            void run(() => api(path, 'DELETE'), 'アクションを削除しました。')
          }
        >
          削除
        </button>
      </div>
      {editing && (
        <ActionForm
          initialText={action.text}
          submitLabel="保存"
          onSave={(text) =>
            run(
              () => api(path, 'PATCH', { text }),
              'アクションを更新しました。',
            )
          }
        />
      )}
    </li>
  );
}

function ActionList({ actions }: { actions: NextActionView[] }) {
  return (
    <section className="panel">
      <h2>次のアクション</h2>
      {actions.length ? (
        <ul className="letters">
          {actions.map((action) => (
            <ActionItem key={action.id} action={action} />
          ))}
        </ul>
      ) : (
        <p>まだアクションはありません。伸びしろの手紙から作れます。</p>
      )}
    </section>
  );
}

export default function ReviewPage() {
  const { version, run } = useWorkspace();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  return (
    <>
      <Heading index="04　REVIEW" title="ふりかえり">
        届いた手紙を、開封日ごとに読み返します。
      </Heading>
      <Data key={version} load={load}>
        {([{ periods }, actions]) => {
          const index = Math.max(
            0,
            periods.findIndex((period) => period.openDate === selectedDate),
          );
          const period = periods[index];
          if (!period)
            return (
              <>
                <p className="panel">
                  まだ届いた手紙はありません。開封日になると、ここで読み返せます。
                </p>
                <ActionList actions={actions} />
              </>
            );
          const previous = periods[index + 1];
          return (
            <>
              <div
                className="actions period-selector"
                role="group"
                aria-label="開封日を選択"
              >
                {periods.map(({ openDate, totalCount }) => (
                  <button
                    key={openDate}
                    aria-pressed={openDate === period.openDate}
                    onClick={() => setSelectedDate(openDate)}
                  >
                    {openDate}（{totalCount} 件）
                  </button>
                ))}
              </div>
              <section className="panel">
                <h2>{period.openDate} 開封分</h2>
                <dl className="metrics review-metrics">
                  <div>
                    <dt>合計</dt>
                    <dd>{period.totalCount} 件</dd>
                  </div>
                  <div>
                    <dt>強み</dt>
                    <dd>{period.strength.length} 件</dd>
                  </div>
                  <div>
                    <dt>伸びしろ</dt>
                    <dd>{period.growth.length} 件</dd>
                  </div>
                  <div>
                    <dt>差出人数</dt>
                    <dd>{period.senderCount} 人</dd>
                  </div>
                </dl>
                {previous && (
                  <p>
                    前回（{previous.openDate}）は {previous.totalCount}{' '}
                    件でした。
                  </p>
                )}
              </section>
              <ActionList actions={actions} />
              <div className="columns review-columns">
                {(['strength', 'growth'] as const).map((category) => (
                  <section key={category}>
                    <h2 className="section-title">{categories[category]}</h2>
                    <div className="letters">
                      {!period[category].length && (
                        <p className="panel">この期間の手紙はありません。</p>
                      )}
                      {period[category].map((item) => (
                        <article key={item.id} className="panel letter">
                          <div className="row">
                            <h3>{item.fromUser.name} さんより</h3>
                            <Chip category={item.category} />
                          </div>
                          <p className="body-text">{item.body}</p>
                          <footer>
                            <span>書いた日：{item.createdDate}</span>
                            {item.category === 'growth' && (
                              <ActionForm
                                submitLabel="アクションにする"
                                onSave={(text) =>
                                  run(
                                    () =>
                                      api('actions', 'POST', {
                                        feedbackId: item.id,
                                        text,
                                      }),
                                    'アクションに追加しました。',
                                  )
                                }
                              />
                            )}
                          </footer>
                        </article>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </>
          );
        }}
      </Data>
    </>
  );
}
