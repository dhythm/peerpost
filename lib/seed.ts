import type {
  Database,
  Feedback,
  FeedbackCategory,
  MemberRole,
  User,
} from './types';

function seedRole(userId: string): MemberRole {
  if (userId === 'me' || userId === 'yamada') return 'admin';
  if (userId === 'sato' || userId === 'nakamura') return 'manager';
  return 'member';
}

export function deliveryText(count: number) {
  return `フィードバックが${count}件届きました。受信箱で読めます。`;
}

export function thanksText(name: string) {
  return `${name}さんから、届いた手紙へのお礼が届きました。`;
}

export function bonusText(name: string, points: number) {
  return `${name}さんからピアボーナス${points}ptが届きました。`;
}

export function nudgeText() {
  return '最近、誰のいいところを見ましたか？ 小さな気づきを書き留めておきましょう。';
}

export default function seed(
  today: string,
  addDays: (date: string, days: number) => string,
  nextOpenDate: (date: string) => string,
): Database {
  const upcoming = nextOpenDate(today);
  const previous = addDays(today, -14);
  const user = (id: string, name: string, bio: string): User => ({
    id,
    name,
    bio,
  });
  const acme = [
    user('me', '自分', 'プロダクト開発チームのリーダー。'),
    user('sato', '佐藤 葵', 'プロダクトマネージャー。'),
    user('tanaka', '田中 蓮', 'エンジニア。'),
    user('suzuki', '鈴木 咲', 'デザイナー。'),
    user('takahashi', '高橋 颯', 'エンジニア。'),
    user('ito', '伊藤 凛', 'カスタマーサクセス。'),
  ];
  const beta = [
    user('yamada', '山田 健', '営業チームのリーダー。'),
    user('nakamura', '中村 美咲', '営業。'),
    user('kobayashi', '小林 翔', 'マーケター。'),
    user('kato', '加藤 結', '営業。'),
  ];
  const feedback: Feedback[] = [];
  function add(
    tenantId: string,
    fromUserId: string,
    toUserId: string,
    category: FeedbackCategory,
    body: string,
    offset: number,
    openDate: string,
  ) {
    feedback.push({
      id: `feedback-${feedback.length + 1}`,
      tenantId,
      fromUserId,
      toUserId,
      category,
      body,
      createdDate: addDays(today, offset),
      openDate,
      notifiedDate: openDate === previous ? previous : null,
    });
  }
  add(
    'acme',
    'sato',
    'me',
    'strength',
    'プロジェクトの遅延リスクを早い段階で共有してくれたおかげで、チーム全体の計画を立て直せました。',
    -40,
    previous,
  );
  add(
    'acme',
    'tanaka',
    'me',
    'growth',
    '会議での発言が要点に集中しすぎて、背景の共有が少ないことがあります。最初に前提を一言添えてもらえると助かります。',
    -35,
    previous,
  );
  add(
    'acme',
    'suzuki',
    'me',
    'strength',
    'デザインの意図を言語化して伝えてくれるので、認識のずれが減りました。',
    -30,
    previous,
  );
  add(
    'acme',
    'suzuki',
    'ito',
    'strength',
    '顧客対応の記録が丁寧で、開発側が状況を把握しやすいです。',
    -33,
    previous,
  );
  add(
    'acme',
    'takahashi',
    'me',
    'strength',
    'コードレビューが速くて的確です。指摘の理由まで書いてくれるので学びが多いです。',
    -3,
    upcoming,
  );
  add(
    'acme',
    'ito',
    'me',
    'growth',
    '顧客の声をもう少し頻繁に共有してもらえると、開発の優先順位がつけやすくなります。',
    -2,
    upcoming,
  );
  add(
    'acme',
    'me',
    'sato',
    'strength',
    '顧客インタビューの段取りが的確で、開発側が本質に集中できました。',
    -5,
    upcoming,
  );
  add(
    'acme',
    'me',
    'tanaka',
    'growth',
    '設計の判断理由をドキュメントに残してもらえると、後から追う人が助かります。',
    -4,
    upcoming,
  );
  add(
    'acme',
    'sato',
    'tanaka',
    'strength',
    '障害対応の切り分けが速く、チームの安心感につながっています。',
    -20,
    upcoming,
  );
  add(
    'acme',
    'tanaka',
    'suzuki',
    'growth',
    '画面の状態遷移を先に共有してもらえると、実装の手戻りが減ります。',
    -18,
    upcoming,
  );
  add(
    'acme',
    'ito',
    'sato',
    'strength',
    '顧客の温度感を数字と一緒に伝えてくれるので、優先順位の議論が前に進みます。',
    -6,
    upcoming,
  );
  add(
    'beta',
    'yamada',
    'nakamura',
    'strength',
    '商談の事前準備が徹底していて、顧客からの信頼につながっています。',
    -30,
    previous,
  );
  add(
    'beta',
    'nakamura',
    'yamada',
    'growth',
    '方針の変更はもう少し早めに共有してもらえると、現場の調整が楽になります。',
    -7,
    upcoming,
  );
  add(
    'beta',
    'kobayashi',
    'kato',
    'strength',
    '資料の見せ方が分かりやすく、提案の通過率が上がっています。',
    -9,
    upcoming,
  );
  return {
    currentUserId: 'me',
    dayOffset: 0,
    settledDate: today,
    accounts: [],
    sessions: [],
    users: [...acme, ...beta],
    tenants: [
      { id: 'acme', name: '株式会社アクメ', openDate: upcoming },
      { id: 'beta', name: '株式会社ベータワークス', openDate: upcoming },
    ],
    memberships: Object.entries({ acme, beta }).flatMap(([tenantId, users]) =>
      users.map(({ id }) => ({
        tenantId,
        userId: id,
        role: seedRole(id),
      })),
    ),
    feedback,
    bonusGrants: [
      {
        id: 'bonus-1',
        tenantId: 'acme',
        feedbackId: 'feedback-1',
        fromUserId: 'me',
        toUserId: 'sato',
        points: 30,
        createdDate: addDays(previous, 1),
      },
    ],
    thanks: [
      {
        id: 'thanks-1',
        tenantId: 'acme',
        feedbackId: 'feedback-1',
        fromUserId: 'me',
        toUserId: 'sato',
        body: 'ありがとうございます。早めに共有してもらえたおかげで、計画を立て直せました。',
        createdDate: addDays(previous, 1),
      },
    ],
    actions: [
      {
        id: 'action-1',
        tenantId: 'acme',
        userId: 'me',
        feedbackId: 'feedback-2',
        text: '会議の冒頭で、背景と前提を一言添える。',
        done: false,
        createdDate: addDays(today, -13),
      },
    ],
    drafts: [
      {
        id: 'draft-1',
        tenantId: 'acme',
        userId: 'me',
        toUserId: 'suzuki',
        category: 'growth',
        body: 'デザインの意図を言語化してくれる点について、もう少し具体的な場面を思い出して書く。',
        createdDate: addDays(today, -1),
        updatedDate: addDays(today, -1),
      },
    ],
    notifications: [
      {
        id: 'bonus-notice-sato',
        userId: 'sato',
        type: 'bonus',
        text: bonusText('自分', 30),
        date: addDays(previous, 1),
        read: false,
      },
      {
        id: 'thanks-notice-sato',
        userId: 'sato',
        type: 'thanks',
        text: thanksText('自分'),
        date: addDays(previous, 1),
        read: false,
      },
      ...['me', 'ito', 'nakamura'].map((userId) => ({
        id: `delivery-${userId}`,
        userId,
        type: 'delivery' as const,
        text: deliveryText(
          feedback.filter(
            (item) => item.toUserId === userId && item.notifiedDate,
          ).length,
        ),
        date: previous,
        read: false,
      })),
    ],
  };
}
