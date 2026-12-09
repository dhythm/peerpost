'use client';

import type { ManagerSummaryView, MemberRole } from '../../lib/types';
import { api, Data, Heading } from '../workspace';

const load = () => api<ManagerSummaryView>('manager');
const roleLabels: Record<MemberRole, string> = {
  admin: '管理者',
  manager: 'マネージャー',
  member: 'メンバー',
};

export default function ManagerPage() {
  return (
    <>
      <Heading index="06　MANAGER" title="マネージャー集計">
        チームの参加状況と件数だけを確認できます。手紙の本文は表示されません。
      </Heading>
      <Data load={load}>
        {({ tenant, participation, categoryRatio, totals, members }) => (
          <>
            <section className="panel">
              <h2>{tenant.name}</h2>
              <h3>参加率</h3>
              <p>
                書いた人 {participation.writers} 人（{participation.writersRate}
                %）、 受け取った人 {participation.receivers} 人（
                {participation.receiversRate}%）
              </p>
              <h3>カテゴリ比率</h3>
              <p>
                強み {categoryRatio.strength}%、伸びしろ {categoryRatio.growth}%
              </p>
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
              <p>
                送信件数は封印中も含みます。受信件数は配送済みの手紙のみです。
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        '名前',
                        'ロール',
                        '送った件数',
                        '受け取った強み',
                        '受け取った伸びしろ',
                        '受信合計',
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
                        <td>{roleLabels[member.role]}</td>
                        <td>{member.sentTotal}</td>
                        <td>{member.receivedStrength}</td>
                        <td>{member.receivedGrowth}</td>
                        <td>{member.receivedTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </Data>
    </>
  );
}
