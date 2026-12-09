'use client';

import type { AnalyticsView, MeView, RelationsView } from '../../lib/types';
import { api, Data, Heading, useWorkspace } from '../workspace';

const load = () =>
  Promise.all([api<AnalyticsView>('analytics'), api<MeView>('auth/me')]);
const loadRelations = () => api<RelationsView>('analytics/relations');

function RelationsPanel({ members, matrix, participation }: RelationsView) {
  const { writers, writersRate, receivers, receiversRate, silent, oneWay } =
    participation;
  const counts = new Map(
    members.map(({ user }) => [user.id, new Map<string, number>()]),
  );
  for (const { fromUserId, toUserId, total } of matrix)
    counts.get(fromUserId)!.set(toUserId, total);
  return (
    <section className="panel section-title">
      <h2>関係の見える化</h2>
      <p>件数と関係だけを表示します。手紙の本文は表示されません。</p>
      <h3>参加率</h3>
      <p>
        書いた人 {writers} 人（{writersRate}%）、受け取った人 {receivers} 人（
        {receiversRate}%）
      </p>
      <p>
        {silent.length
          ? `まだ書いていないメンバー：${silent.map((user) => user.name).join('、')}`
          : '全員が書いています'}
      </p>
      <div className="table-scroll">
        <table>
          <caption>差出人から宛先への手紙の件数（封印中も含む）</caption>
          <thead>
            <tr>
              <th scope="col">差出人 ＼ 宛先</th>
              {members.map(({ user }) => (
                <th key={user.id} scope="col">
                  {user.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map(({ user: sender }) => (
              <tr key={sender.id}>
                <th scope="row">{sender.name}</th>
                {members.map(({ user: recipient }) => (
                  <td key={recipient.id}>
                    {counts.get(sender.id)?.get(recipient.id) ?? '・'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {oneWay.length > 0 && (
        <>
          <h3>一方通行の関係</h3>
          <ul>
            {oneWay.map(({ fromUser, toUser }) => (
              <li key={JSON.stringify([fromUser.id, toUser.id])}>
                {fromUser.name} → {toUser.name}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function AnalyticsPage() {
  const { run, busy, state } = useWorkspace();
  return (
    <>
      <Heading index="05　ANALYTICS" title="アナリティクス">
        管理者ビューのモックです。
      </Heading>
      <Data load={load}>
        {([{ tenant, members, totals }, me]) => (
          <>
            <section className="panel">
              <div className="row">
                <h2>{tenant.name}</h2>
                <span>開封日：{tenant.openDate}</span>
              </div>
              <dl className="metrics">
                {[
                  ['総件数', totals.feedbackTotal],
                  ['強み', totals.strengthTotal],
                  ['伸びしろ', totals.growthTotal],
                  ['配送済み', totals.deliveredCount],
                  ['封印中', totals.sealedCount],
                  ['メンバー数', totals.memberCount],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="panel section-title">
              <h2>メンバー別の集計</h2>
              <p>受信件数は配送済みの手紙のみ、送信件数は封印中も含みます。</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        'メンバー',
                        '受け取った強み',
                        '受け取った伸びしろ',
                        '受信合計',
                        '送った件数',
                      ].map((label) => (
                        <th key={label} scope="col">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.user.id}>
                        <th scope="row">{member.user.name}</th>
                        <td>{member.receivedStrength}</td>
                        <td>{member.receivedGrowth}</td>
                        <td>{member.receivedTotal}</td>
                        <td>{member.sentTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            {me.role === 'admin' && (
              <Data load={loadRelations}>
                {(relations) => <RelationsPanel {...relations} />}
              </Data>
            )}
            {me.role === 'admin' && (
              <form
                className="panel section-title"
                onSubmit={(event) => {
                  event.preventDefault();
                  const openDate = new FormData(event.currentTarget).get(
                    'openDate',
                  );
                  void run(
                    () => api('settings/open-date', 'POST', { openDate }),
                    '開封日を保存しました。',
                  );
                }}
              >
                <h2>開封日の設定</h2>
                <p>変更はこれから書く手紙にのみ反映されます。</p>
                <label>
                  新しい開封日
                  <input
                    type="date"
                    name="openDate"
                    required
                    min={new Date(Date.parse(state.today) + 86400000)
                      .toISOString()
                      .slice(0, 10)}
                    defaultValue={tenant.openDate}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  保存
                </button>
              </form>
            )}
          </>
        )}
      </Data>
    </>
  );
}
