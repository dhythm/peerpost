import { randomBytes, randomUUID } from 'node:crypto';
import seed, { bonusText, deliveryText, nudgeText, thanksText } from './seed';
import { nextOpenDate } from './open-date';
import type {
  AnalyticsView,
  BonusHistoryItem,
  BonusSummaryView,
  Database,
  DeliveredFeedbackView,
  Draft,
  DraftView,
  Feedback,
  InboxView,
  ManagerSummaryView,
  MeView,
  MemberView,
  NextAction,
  NextActionView,
  NotificationView,
  RelationsView,
  ReviewView,
  SentFeedbackView,
  StateView,
  User,
  UserProfile,
} from './types';

type Input = Record<string, unknown>;
const BONUS_BUDGET = 100;
const BONUS_POINTS = [10, 30, 50];
const percentage = (count: number, total: number) =>
  total ? Math.round((count * 1000) / total) / 10 : 0;
const iso = (value: string | number) =>
  new Date(value).toISOString().slice(0, 10);
const realToday = () => iso(Date.now());
const addDays = (date: string, days: number) =>
  iso(Date.parse(date) + days * 86400000);
const date = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  iso(value) === value;
export { nextOpenDate } from './open-date';
export function initialData() {
  return seed(realToday(), addDays, nextOpenDate);
}

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}
function text(value: unknown, message = '未入力の項目があります。') {
  if (typeof value !== 'string' || !value.trim()) fail(400, message);
  return value.trim();
}
function byId<Item extends { id: string }>(items: Item[], id: unknown) {
  return (
    items.find((item) => item.id === id) ?? fail(404, '対象が見つかりません。')
  );
}
const profile = ({ id, name, bio }: User): UserProfile => ({ id, name, bio });
const summary = ({ id, name }: User) => ({ id, name });
const content = ({ id, category, body, createdDate, openDate }: Feedback) => ({
  id,
  category,
  body,
  createdDate,
  openDate,
});

export function domain(db: Database) {
  const today = () => addDays(realToday(), db.dayOffset);
  const currentUser = () =>
    db.users.find((user) => user.id === db.currentUserId) ?? null;
  const requireUser = () =>
    currentUser() ?? fail(401, 'ログインしてください。');
  const membershipOf = (userId: string) =>
    db.memberships.find((row) => row.userId === userId);
  function currentTenant() {
    const membership = membershipOf(requireUser().id);
    return (
      db.tenants.find((tenant) => tenant.id === membership?.tenantId) ??
      fail(400, 'テナントに所属していません。')
    );
  }
  function settle() {
    const day = today();
    if (day <= db.settledDate) return;
    const weekAgo = addDays(day, -7);
    for (const { tenantId, userId } of db.memberships) {
      if (
        !db.memberships.some(
          (member) => member.tenantId === tenantId && member.userId !== userId,
        ) ||
        db.feedback.some(
          (item) => item.tenantId === tenantId && item.fromUserId === userId,
        ) ||
        db.notifications.some(
          (item) =>
            item.userId === userId &&
            item.type === 'nudge' &&
            item.date > weekAgo,
        )
      )
        continue;
      db.notifications.unshift({
        id: randomUUID(),
        userId,
        type: 'nudge',
        text: nudgeText(),
        date: day,
        read: false,
      });
    }
    for (const { id } of db.tenants) {
      const counts = new Map<string, number>();
      for (const item of db.feedback) {
        if (
          item.tenantId !== id ||
          item.openDate > day ||
          item.notifiedDate !== null
        )
          continue;
        counts.set(item.toUserId, (counts.get(item.toUserId) ?? 0) + 1);
        item.notifiedDate = day;
      }
      for (const [userId, count] of counts)
        db.notifications.unshift({
          id: randomUUID(),
          userId,
          type: 'delivery',
          text: deliveryText(count),
          date: day,
          read: false,
        });
    }
    db.settledDate = day;
  }
  settle();
  function me(): MeView {
    const user = currentUser();
    if (!user) return { user: null, tenant: null, role: null };
    return {
      user: profile(user),
      tenant: currentTenant(),
      role: membershipOf(user.id)!.role,
    };
  }
  function state(): StateView {
    const { user, tenant, role } = me();
    return {
      today: today(),
      me: user,
      tenant,
      role,
      unread: user
        ? db.notifications.filter(
            (item) => item.userId === user.id && !item.read,
          ).length
        : 0,
    };
  }
  function signIn({ provider, name: inputName }: Input) {
    if (provider !== 'line' && provider !== 'google')
      fail(400, 'プロバイダが正しくありません。');
    const name = text(inputName);
    if (Array.from(name).length > 20)
      fail(400, '名前は20文字以内で入力してください。');
    const day = today();
    const account = db.accounts.find(
      (row) => row.providerId === provider && row.accountId === name,
    );
    let user: User;
    if (account) user = byId(db.users, account.userId);
    else {
      const existing = db.users.find(
        (candidate) =>
          candidate.name === name &&
          !db.accounts.some(
            (row) => row.userId === candidate.id && row.providerId === provider,
          ),
      );
      user = existing ?? { id: randomUUID(), name, bio: '' };
      if (!existing) {
        db.users.push(user);
        db.memberships.push({
          tenantId: 'acme',
          userId: user.id,
          role: 'member',
        });
      }
      db.accounts.push({
        id: randomUUID(),
        userId: user.id,
        providerId: provider,
        accountId: name,
        createdAt: day,
      });
    }
    const token = randomBytes(24).toString('base64url');
    db.sessions.push({
      token,
      userId: user.id,
      createdAt: day,
      expiresAt: addDays(day, 30),
    });
    return { user: profile(user), token };
  }
  function signOut(token: unknown) {
    db.sessions = db.sessions.filter((session) => session.token !== token);
    return { ok: true };
  }
  function sessionUser(token: unknown) {
    const session = db.sessions.find((row) => row.token === token);
    if (!session) return null;
    if (today() <= session.expiresAt) return session.userId;
    signOut(token);
    return null;
  }
  function members(): MemberView[] {
    const tenant = currentTenant();
    const roles = new Map(
      db.memberships
        .filter((row) => row.tenantId === tenant.id)
        .map((row) => [row.userId, row.role]),
    );
    return db.users.flatMap((user) => {
      const role = roles.get(user.id);
      return role
        ? [{ ...profile(user), role, isMe: user.id === db.currentUserId }]
        : [];
    });
  }
  function thanksFor(letter: Feedback) {
    const reply = db.thanks.find(
      (item) =>
        item.tenantId === letter.tenantId && item.feedbackId === letter.id,
    );
    return reply ? { body: reply.body, createdDate: reply.createdDate } : null;
  }
  function sentView(item: Feedback): SentFeedbackView {
    const toUser = summary(byId(db.users, item.toUserId));
    const thanks = thanksFor(item);
    return {
      ...content(item),
      toUser,
      status: item.openDate <= today() ? 'delivered' : 'sealed',
      thanks: thanks ? { ...thanks, fromUser: toUser } : null,
    };
  }
  function recipient(toUserId: unknown, tenantId: string) {
    if (
      typeof toUserId !== 'string' ||
      toUserId === db.currentUserId ||
      !db.memberships.some(
        (row) => row.tenantId === tenantId && row.userId === toUserId,
      )
    )
      fail(400, '宛先が正しくありません。');
    return toUserId;
  }
  function feedbackCategory(category: unknown) {
    if (category !== 'strength' && category !== 'growth')
      fail(400, 'カテゴリが正しくありません。');
    return category;
  }
  function createFeedback(input: Input) {
    const tenant = currentTenant();
    const toUserId = recipient(input.toUserId, tenant.id);
    const category = feedbackCategory(input.category);
    const message = '本文は1文字以上1000文字以内で入力してください。';
    const body = text(input.body, message);
    if (Array.from(body).length > 1000) fail(400, message);
    const day = today();
    const item: Feedback = {
      id: randomUUID(),
      tenantId: tenant.id,
      fromUserId: db.currentUserId,
      toUserId,
      category,
      body,
      createdDate: day,
      openDate: tenant.openDate > day ? tenant.openDate : nextOpenDate(day),
      notifiedDate: null,
    };
    db.feedback.unshift(item);
    return sentView(item);
  }
  function ownDrafts() {
    const tenant = currentTenant();
    return db.drafts.filter(
      (item) => item.tenantId === tenant.id && item.userId === db.currentUserId,
    );
  }
  function ownDraft(id: string) {
    return (
      ownDrafts().find((item) => item.id === id) ??
      fail(404, '下書きが見つかりません。')
    );
  }
  function draftView({
    id,
    toUserId,
    category,
    body,
    createdDate,
    updatedDate,
  }: Draft): DraftView {
    return {
      id,
      toUser: toUserId === null ? null : summary(byId(db.users, toUserId)),
      category,
      body,
      createdDate,
      updatedDate,
    };
  }
  function drafts() {
    return ownDrafts()
      .sort((first, second) =>
        second.updatedDate.localeCompare(first.updatedDate),
      )
      .map(draftView);
  }
  function draftContent(
    { toUserId, category = 'strength', body }: Input,
    tenantId: string,
  ): Pick<Draft, 'toUserId' | 'category' | 'body'> {
    const target = toUserId === null ? null : recipient(toUserId, tenantId);
    if (typeof body !== 'string' || Array.from(body.trim()).length > 1000)
      fail(400, '本文は1000文字以内で入力してください。');
    return {
      toUserId: target,
      category: feedbackCategory(category),
      body: body.trim(),
    };
  }
  function createDraft(input: Input) {
    const tenantId = currentTenant().id;
    const day = today();
    const item: Draft = {
      ...draftContent(input, tenantId),
      id: randomUUID(),
      tenantId,
      userId: db.currentUserId,
      createdDate: day,
      updatedDate: day,
    };
    db.drafts.unshift(item);
    return draftView(item);
  }
  function updateDraft(id: string, input: Input) {
    const item = ownDraft(id);
    Object.assign(item, draftContent(input, item.tenantId), {
      updatedDate: today(),
    });
    return draftView(item);
  }
  function deleteDraft(id: string) {
    const item = ownDraft(id);
    db.drafts.splice(db.drafts.indexOf(item), 1);
    return { ok: true };
  }
  function sendDraft(id: string, input: Input) {
    const item = ownDraft(id);
    const sent = createFeedback(draftContent(input, item.tenantId));
    db.drafts.splice(db.drafts.indexOf(item), 1);
    return sent;
  }
  function sentFeedback() {
    const tenant = currentTenant();
    return db.feedback
      .filter(
        (item) =>
          item.tenantId === tenant.id && item.fromUserId === db.currentUserId,
      )
      .sort((first, second) =>
        second.createdDate.localeCompare(first.createdDate),
      )
      .map(sentView);
  }
  function deleteFeedback(id: string) {
    const tenant = currentTenant();
    const index = db.feedback.findIndex(
      (item) => item.tenantId === tenant.id && item.id === id,
    );
    if (index < 0) fail(404, 'フィードバックが見つかりません。');
    const item = db.feedback[index];
    if (item.fromUserId !== db.currentUserId)
      fail(403, '自分の書いたものだけ削除できます。');
    if (item.openDate <= today())
      fail(400, '開封日を過ぎたため削除できません。');
    db.feedback.splice(index, 1);
    return { ok: true };
  }
  function receivedFeedback() {
    const tenant = currentTenant();
    return db.feedback.filter(
      (item) =>
        item.tenantId === tenant.id && item.toUserId === db.currentUserId,
    );
  }
  function bonusStatusFor(items: Feedback[]) {
    const tenantId = currentTenant().id;
    const openDates = new Map(items.map((item) => [item.id, item.openDate]));
    const pointsByLetter = new Map<string, number>();
    const spentByDate = new Map<string, number>();
    for (const grant of db.bonusGrants) {
      if (grant.tenantId !== tenantId || grant.fromUserId !== db.currentUserId)
        continue;
      const openDate = openDates.get(grant.feedbackId);
      if (openDate === undefined) continue;
      pointsByLetter.set(grant.feedbackId, grant.points);
      spentByDate.set(
        openDate,
        (spentByDate.get(openDate) ?? 0) + grant.points,
      );
    }
    return (item: Feedback) => {
      const points = pointsByLetter.get(item.id);
      return {
        bonus: points === undefined ? null : { points },
        bonusRemaining: BONUS_BUDGET - (spentByDate.get(item.openDate) ?? 0),
      };
    };
  }
  function deliveredFeedback(items: Feedback[], day: string) {
    const bonusStatus = bonusStatusFor(items);
    return items
      .filter((item) => item.openDate <= day)
      .sort(
        (first, second) =>
          second.openDate.localeCompare(first.openDate) ||
          second.createdDate.localeCompare(first.createdDate),
      )
      .map((item) => ({
        ...content(item),
        fromUser: summary(byId(db.users, item.fromUserId)),
        thanks: thanksFor(item),
        ...bonusStatus(item),
      }));
  }
  function inbox(): InboxView {
    const items = receivedFeedback();
    const day = today();
    const sealedDates = items
      .filter((item) => item.openDate > day)
      .map((item) => item.openDate)
      .sort();
    return {
      sealedCount: sealedDates.length,
      nextOpenDate: sealedDates[0] ?? null,
      delivered: deliveredFeedback(items, day),
    };
  }
  function createThanks({ feedbackId, body }: Input) {
    const letter =
      receivedFeedback().find((item) => item.id === feedbackId) ??
      fail(404, '対象の手紙が見つかりません。');
    const day = today();
    if (letter.openDate > day) fail(400, '届いた手紙にだけお礼を送れます。');
    if (thanksFor(letter)) fail(400, 'この手紙にはお礼を送済みです。');
    const message = 'お礼は1文字以上200文字以内で入力してください。';
    const trimmed = text(body, message);
    if (Array.from(trimmed).length > 200) fail(400, message);
    const reply = { body: trimmed, createdDate: day };
    db.thanks.unshift({
      id: randomUUID(),
      tenantId: letter.tenantId,
      feedbackId: letter.id,
      fromUserId: letter.toUserId,
      toUserId: letter.fromUserId,
      ...reply,
    });
    db.notifications.unshift({
      id: randomUUID(),
      userId: letter.fromUserId,
      type: 'thanks',
      text: thanksText(requireUser().name),
      date: day,
      read: false,
    });
    return reply;
  }
  function createBonus({ feedbackId, points }: Input) {
    const items = receivedFeedback();
    const letter =
      items.find((item) => item.id === feedbackId) ??
      fail(404, '対象の手紙が見つかりません。');
    if (letter.category !== 'strength')
      fail(400, 'ピアボーナスは「強み」の手紙にだけ贈れます。');
    const createdDate = today();
    if (letter.openDate > createdDate) fail(400, '届いた手紙にだけ贈れます。');
    const { bonus, bonusRemaining } = bonusStatusFor(items)(letter);
    if (bonus) fail(400, 'この手紙にはボーナスを贈済みです。');
    if (typeof points !== 'number' || !BONUS_POINTS.includes(points))
      fail(400, 'ポイントは10・30・50のいずれかです。');
    if (points > bonusRemaining)
      fail(400, 'この開封分の付与上限（100pt）を超えます。');
    db.bonusGrants.unshift({
      id: randomUUID(),
      tenantId: letter.tenantId,
      feedbackId: letter.id,
      fromUserId: letter.toUserId,
      toUserId: letter.fromUserId,
      points,
      createdDate,
    });
    db.notifications.unshift({
      id: randomUUID(),
      userId: letter.fromUserId,
      type: 'bonus',
      text: bonusText(requireUser().name, points),
      date: createdDate,
      read: false,
    });
    return { points, createdDate };
  }
  function bonusSummary(): BonusSummaryView {
    const tenantId = currentTenant().id;
    const grants = db.bonusGrants.filter(
      (grant) => grant.tenantId === tenantId,
    );
    function history(own: 'fromUserId' | 'toUserId'): BonusHistoryItem[] {
      const other = own === 'fromUserId' ? 'toUserId' : 'fromUserId';
      return grants
        .filter((grant) => grant[own] === db.currentUserId)
        .sort((first, second) =>
          second.createdDate.localeCompare(first.createdDate),
        )
        .map((grant) => ({
          id: grant.id,
          points: grant.points,
          createdDate: grant.createdDate,
          feedbackId: grant.feedbackId,
          user: summary(byId(db.users, grant[other])),
        }));
    }
    const received = history('toUserId');
    const granted = history('fromUserId');
    const total = (items: BonusHistoryItem[]) =>
      items.reduce((sum, item) => sum + item.points, 0);
    return {
      received,
      granted,
      receivedTotal: total(received),
      grantedTotal: total(granted),
    };
  }
  function review(): ReviewView {
    const groups = new Map<string, DeliveredFeedbackView[]>();
    for (const item of deliveredFeedback(receivedFeedback(), today())) {
      const letters = groups.get(item.openDate);
      if (letters) letters.push(item);
      else groups.set(item.openDate, [item]);
    }
    return {
      periods: Array.from(groups, ([openDate, letters]) => ({
        openDate,
        strength: letters.filter((item) => item.category === 'strength'),
        growth: letters.filter((item) => item.category === 'growth'),
        totalCount: letters.length,
        senderCount: new Set(letters.map((item) => item.fromUser.id)).size,
      })),
    };
  }
  function ownActions() {
    const tenant = currentTenant();
    return db.actions.filter(
      (item) => item.tenantId === tenant.id && item.userId === db.currentUserId,
    );
  }
  function ownAction(id: string) {
    return (
      ownActions().find((item) => item.id === id) ??
      fail(404, 'アクションが見つかりません。')
    );
  }
  function actionView({
    id,
    text,
    done,
    createdDate,
    feedbackId,
  }: NextAction): NextActionView {
    const letter = byId(db.feedback, feedbackId);
    return {
      id,
      text,
      done,
      createdDate,
      feedback: {
        id: letter.id,
        body: letter.body,
        createdDate: letter.createdDate,
        openDate: letter.openDate,
        fromUser: summary(byId(db.users, letter.fromUserId)),
      },
    };
  }
  function actions() {
    return ownActions()
      .sort(
        (first, second) =>
          Number(first.done) - Number(second.done) ||
          second.createdDate.localeCompare(first.createdDate),
      )
      .map(actionView);
  }
  function actionText(value: unknown) {
    const message = 'アクションは1文字以上200文字以内で入力してください。';
    const trimmed = text(value, message);
    if (Array.from(trimmed).length > 200) fail(400, message);
    return trimmed;
  }
  function createAction({ feedbackId, text }: Input) {
    const letter =
      receivedFeedback().find((item) => item.id === feedbackId) ??
      fail(404, '対象の手紙が見つかりません。');
    const day = today();
    if (letter.openDate > day) fail(400, '届いた手紙からのみ作れます。');
    if (letter.category !== 'growth')
      fail(400, 'アクションは「伸びしろ」の手紙から作れます。');
    const item: NextAction = {
      id: randomUUID(),
      tenantId: letter.tenantId,
      userId: db.currentUserId,
      feedbackId: letter.id,
      text: actionText(text),
      done: false,
      createdDate: day,
    };
    db.actions.unshift(item);
    return actionView(item);
  }
  function updateAction(id: string, input: Input) {
    const item = ownAction(id);
    if ('done' in input && typeof input.done !== 'boolean')
      fail(400, '完了状態は真偽値で指定してください。');
    if ('text' in input) item.text = actionText(input.text);
    if (typeof input.done === 'boolean') item.done = input.done;
    return actionView(item);
  }
  function deleteAction(id: string) {
    const item = ownAction(id);
    db.actions.splice(db.actions.indexOf(item), 1);
    return { ok: true };
  }
  function analytics(): AnalyticsView {
    const tenant = currentTenant();
    const day = today();
    const items = db.feedback.filter((item) => item.tenantId === tenant.id);
    const delivered = items.filter((item) => item.openDate <= day);
    const strengthCount = (rows: Feedback[]) =>
      rows.filter((item) => item.category === 'strength').length;
    const roster = members().map((member) => {
      const received = delivered.filter((item) => item.toUserId === member.id);
      const receivedStrength = strengthCount(received);
      return {
        user: summary(member),
        role: member.role,
        receivedStrength,
        receivedGrowth: received.length - receivedStrength,
        receivedTotal: received.length,
        sentTotal: items.filter((item) => item.fromUserId === member.id).length,
      };
    });
    const strengthTotal = strengthCount(items);
    return {
      tenant,
      members: roster,
      totals: {
        feedbackTotal: items.length,
        strengthTotal,
        growthTotal: items.length - strengthTotal,
        deliveredCount: delivered.length,
        sealedCount: items.length - delivered.length,
        memberCount: roster.length,
      },
    };
  }
  function managerSummary(): ManagerSummaryView {
    const role = membershipOf(db.currentUserId)?.role;
    if (role !== 'manager' && role !== 'admin')
      fail(
        403,
        'マネージャー向け集計はマネージャーと管理者だけが確認できます。',
      );

    const { tenant, totals, members } = analytics();
    const { memberCount, feedbackTotal } = totals;
    const writers = members.filter((member) => member.sentTotal > 0).length;
    const receivers = members.filter(
      (member) => member.receivedTotal > 0,
    ).length;
    return {
      tenant,
      totals,
      categoryRatio: {
        strength: percentage(totals.strengthTotal, feedbackTotal),
        growth: percentage(totals.growthTotal, feedbackTotal),
      },
      participation: {
        memberCount,
        writers,
        writersRate: percentage(writers, memberCount),
        receivers,
        receiversRate: percentage(receivers, memberCount),
      },
      members,
    };
  }
  function relations(): RelationsView {
    const tenant = currentTenant();
    if (membershipOf(db.currentUserId)?.role !== 'admin')
      fail(403, '関係の集計は管理者だけが確認できます。');

    const day = today();
    const roster = members().map((member) => ({
      user: summary(member),
      role: member.role,
    }));
    const rows = new Map(
      roster.map(({ user }) => [
        user.id,
        { user, sent: new Map<string, RelationsView['matrix'][number]>() },
      ]),
    );
    const deliveredTo = new Set<string>();
    for (const {
      tenantId,
      fromUserId,
      toUserId,
      category,
      openDate,
    } of db.feedback) {
      if (tenantId !== tenant.id) continue;
      const sender = rows.get(fromUserId)!;
      const pair = sender.sent.get(toUserId) ?? {
        fromUserId,
        toUserId,
        strength: 0,
        growth: 0,
        total: 0,
      };
      pair[category]++;
      pair.total++;
      sender.sent.set(toUserId, pair);
      if (openDate <= day) deliveredTo.add(toUserId);
    }

    const matrix: RelationsView['matrix'] = [];
    const oneWay: RelationsView['participation']['oneWay'] = [];
    const silent: RelationsView['participation']['silent'] = [];
    for (const { user, sent } of rows.values()) {
      if (!sent.size) silent.push(user);
      for (const pair of sent.values()) {
        matrix.push(pair);
        const recipient = rows.get(pair.toUserId)!;
        if (!recipient.sent.has(user.id))
          oneWay.push({ fromUser: user, toUser: recipient.user });
      }
    }
    const memberCount = roster.length;
    const writers = memberCount - silent.length;
    const receivers = deliveredTo.size;
    return {
      tenant,
      members: roster,
      matrix,
      participation: {
        memberCount,
        writers,
        writersRate: percentage(writers, memberCount),
        receivers,
        receiversRate: percentage(receivers, memberCount),
        silent,
        oneWay,
      },
    };
  }
  function setOpenDate({ openDate }: Input) {
    const tenant = currentTenant();
    if (membershipOf(db.currentUserId)?.role !== 'admin')
      fail(403, '開封日の変更は管理者だけができます。');
    if (!date(openDate) || openDate <= today())
      fail(400, '開封日は今日より後の日付にしてください。');
    tenant.openDate = openDate;
    return { openDate };
  }
  function notifications(): NotificationView[] {
    const user = requireUser();
    return db.notifications
      .filter((item) => item.userId === user.id)
      .map(({ id, type, text, date, read }) => ({
        id,
        type,
        text,
        date,
        read,
      }));
  }
  function markNotificationsRead() {
    const user = requireUser();
    for (const item of db.notifications)
      if (item.userId === user.id) item.read = true;
    return { ok: true };
  }
  function advance(days: unknown) {
    if (
      typeof days !== 'number' ||
      !Number.isInteger(days) ||
      days < 1 ||
      days > 400
    )
      fail(400, '日数は1〜400の整数で指定してください。');
    db.dayOffset += days;
    settle();
    return { today: today() };
  }
  function reset() {
    Object.assign(db, initialData());
    return state();
  }
  return {
    state,
    users: () => ({ users: db.users.map(profile) }),
    signIn,
    signOut,
    sessionUser,
    me,
    members,
    createFeedback,
    drafts,
    createDraft,
    updateDraft,
    deleteDraft,
    sendDraft,
    sentFeedback,
    deleteFeedback,
    inbox,
    createThanks,
    createBonus,
    bonusSummary,
    review,
    actions,
    createAction,
    updateAction,
    deleteAction,
    analytics,
    managerSummary,
    relations,
    setOpenDate,
    notifications,
    markNotificationsRead,
    advance,
    reset,
  };
}
