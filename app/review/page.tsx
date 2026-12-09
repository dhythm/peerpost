'use client';

import { useState } from 'react';
import type { ReviewView } from '../../lib/types';
import {
  api,
  categories,
  Chip,
  Data,
  Heading,
  useWorkspace,
} from '../workspace';

const load = () => api<ReviewView>('review');

export default function ReviewPage() {
  const { version } = useWorkspace();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  return (
    <>
      <Heading index="04　REVIEW" title="ふりかえり">
        届いた手紙を、開封日ごとに読み返します。
      </Heading>
      <Data key={version} load={load}>
        {({ periods }) => {
          const index = Math.max(
            0,
            periods.findIndex((period) => period.openDate === selectedDate),
          );
          const period = periods[index];
          if (!period)
            return (
              <p className="panel">
                まだ届いた手紙はありません。開封日になると、ここで読み返せます。
              </p>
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
