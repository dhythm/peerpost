export type AuthProvider = 'line' | 'google';
export interface User {
  id: string;
  name: string;
  bio: string;
}
interface Account {
  id: string;
  userId: string;
  providerId: AuthProvider;
  accountId: string;
  createdAt: string;
}
interface Session {
  token: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}
interface Tenant {
  id: string;
  name: string;
  openDate: string;
}
export type MemberRole = 'admin' | 'manager' | 'member';
interface Membership {
  tenantId: string;
  userId: string;
  role: MemberRole;
}
export type FeedbackCategory = 'strength' | 'growth';
export interface Draft {
  id: string;
  tenantId: string;
  userId: string;
  toUserId: string | null;
  category: FeedbackCategory;
  body: string;
  createdDate: string;
  updatedDate: string;
}
export interface DraftView {
  id: string;
  toUser: UserSummary | null;
  category: FeedbackCategory;
  body: string;
  createdDate: string;
  updatedDate: string;
}
export interface NextAction {
  id: string;
  tenantId: string;
  userId: string;
  feedbackId: string;
  text: string;
  done: boolean;
  createdDate: string;
}
export interface NextActionView {
  id: string;
  text: string;
  done: boolean;
  createdDate: string;
  feedback: {
    id: string;
    body: string;
    createdDate: string;
    openDate: string;
    fromUser: UserSummary;
  };
}
export interface Feedback {
  id: string;
  tenantId: string;
  fromUserId: string;
  toUserId: string;
  category: FeedbackCategory;
  body: string;
  createdDate: string;
  openDate: string;
  notifiedDate: string | null;
}
interface Thanks {
  id: string;
  tenantId: string;
  feedbackId: string;
  fromUserId: string;
  toUserId: string;
  body: string;
  createdDate: string;
}
interface BonusGrant {
  id: string;
  tenantId: string;
  feedbackId: string;
  fromUserId: string;
  toUserId: string;
  points: number;
  createdDate: string;
}
export interface BonusHistoryItem {
  id: string;
  points: number;
  createdDate: string;
  user: UserSummary;
  feedbackId: string;
}
export interface BonusSummaryView {
  receivedTotal: number;
  received: BonusHistoryItem[];
  grantedTotal: number;
  granted: BonusHistoryItem[];
}
export interface AppNotification {
  id: string;
  userId: string;
  type: 'delivery' | 'nudge' | 'thanks' | 'bonus';
  text: string;
  date: string;
  read: boolean;
}
export interface Database {
  currentUserId: string;
  users: User[];
  accounts: Account[];
  sessions: Session[];
  tenants: Tenant[];
  memberships: Membership[];
  feedback: Feedback[];
  drafts: Draft[];
  actions: NextAction[];
  thanks: Thanks[];
  bonusGrants: BonusGrant[];
  notifications: AppNotification[];
  dayOffset: number;
  settledDate: string;
}
export type UserProfile = Pick<User, 'id' | 'name' | 'bio'>;
type UserSummary = Pick<User, 'id' | 'name'>;
export interface MemberView extends UserProfile {
  role: MemberRole;
  isMe: boolean;
}
type FeedbackContent = Pick<
  Feedback,
  'id' | 'category' | 'body' | 'createdDate' | 'openDate'
>;
export interface SentFeedbackView extends FeedbackContent {
  toUser: UserSummary;
  status: 'sealed' | 'delivered';
  thanks: { body: string; createdDate: string; fromUser: UserSummary } | null;
}
export interface DeliveredFeedbackView extends FeedbackContent {
  fromUser: UserSummary;
  bonus: { points: number } | null;
  bonusRemaining: number;
  thanks: { body: string; createdDate: string } | null;
}
export interface InboxView {
  sealedCount: number;
  nextOpenDate: string | null;
  delivered: DeliveredFeedbackView[];
}
interface ReviewPeriod {
  openDate: string;
  strength: DeliveredFeedbackView[];
  growth: DeliveredFeedbackView[];
  totalCount: number;
  senderCount: number;
}
export interface ReviewView {
  periods: ReviewPeriod[];
}
export interface AnalyticsView {
  tenant: Tenant;
  members: {
    user: UserSummary;
    role: MemberRole;
    receivedStrength: number;
    receivedGrowth: number;
    receivedTotal: number;
    sentTotal: number;
  }[];
  totals: {
    feedbackTotal: number;
    strengthTotal: number;
    growthTotal: number;
    deliveredCount: number;
    sealedCount: number;
    memberCount: number;
  };
}
export interface ManagerSummaryView {
  tenant: Tenant;
  totals: AnalyticsView['totals'];
  categoryRatio: { strength: number; growth: number };
  participation: {
    memberCount: number;
    writers: number;
    writersRate: number;
    receivers: number;
    receiversRate: number;
  };
  members: AnalyticsView['members'];
}
export interface RelationsView {
  tenant: Tenant;
  members: { user: UserSummary; role: MemberRole }[];
  matrix: {
    fromUserId: string;
    toUserId: string;
    strength: number;
    growth: number;
    total: number;
  }[];
  participation: {
    memberCount: number;
    writers: number;
    writersRate: number;
    receivers: number;
    receiversRate: number;
    silent: UserSummary[];
    oneWay: { fromUser: UserSummary; toUser: UserSummary }[];
  };
}
export interface StateView {
  today: string;
  me: UserProfile | null;
  tenant: Tenant | null;
  role: MemberRole | null;
  unread: number;
}
export interface MeView {
  user: UserProfile | null;
  tenant: Tenant | null;
  role: MemberRole | null;
}
export type NotificationView = Omit<AppNotification, 'userId'>;
