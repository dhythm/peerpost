import { sql } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
} from 'drizzle-orm/pg-core';
import type {
  AppNotification,
  AuthProvider,
  Database,
  FeedbackCategory,
  MemberRole,
} from './types';

const required = () => text().notNull();
const position = () => integer().notNull();
export const users = pgTable('users', {
  id: text().primaryKey(),
  position: position(),
  name: required(),
  bio: required(),
});
export const accounts = pgTable('accounts', {
  id: text().primaryKey(),
  position: position(),
  userId: required().references(() => users.id),
  providerId: text().$type<AuthProvider>().notNull(),
  accountId: required(),
  createdAt: required(),
});
export const sessions = pgTable('sessions', {
  token: text().primaryKey(),
  position: position(),
  userId: required(),
  expiresAt: required(),
  createdAt: required(),
});
export const tenants = pgTable('tenants', {
  id: text().primaryKey(),
  position: position(),
  name: required(),
  openDate: required(),
});
export const memberships = pgTable(
  'memberships',
  {
    tenantId: required().references(() => tenants.id),
    userId: required().references(() => users.id),
    role: text().$type<MemberRole>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.userId] })],
);
export const feedback = pgTable('feedback', {
  id: text().primaryKey(),
  position: position(),
  tenantId: required().references(() => tenants.id),
  fromUserId: required().references(() => users.id),
  toUserId: required().references(() => users.id),
  category: text().$type<FeedbackCategory>().notNull(),
  body: required(),
  createdDate: required(),
  openDate: required(),
  notifiedDate: text(),
});
export const drafts = pgTable('drafts', {
  id: text().primaryKey(),
  position: position(),
  tenantId: required().references(() => tenants.id),
  userId: required().references(() => users.id),
  toUserId: text(),
  category: text().$type<FeedbackCategory>().notNull(),
  body: required(),
  createdDate: required(),
  updatedDate: required(),
});
export const actions = pgTable('actions', {
  id: text().primaryKey(),
  position: position(),
  tenantId: required().references(() => tenants.id),
  userId: required().references(() => users.id),
  feedbackId: required().references(() => feedback.id),
  text: required(),
  done: boolean().notNull(),
  createdDate: required(),
});
export const thanks = pgTable('thanks', {
  id: text().primaryKey(),
  position: position(),
  tenantId: required().references(() => tenants.id),
  feedbackId: required().references(() => feedback.id),
  fromUserId: required().references(() => users.id),
  toUserId: required().references(() => users.id),
  body: required(),
  createdDate: required(),
});
export const bonusGrants = pgTable('bonus_grants', {
  id: text().primaryKey(),
  position: position(),
  tenantId: required().references(() => tenants.id),
  feedbackId: required().references(() => feedback.id),
  fromUserId: required().references(() => users.id),
  toUserId: required().references(() => users.id),
  points: integer().notNull(),
  createdDate: required(),
});
export const notifications = pgTable('notifications', {
  id: text().primaryKey(),
  position: position(),
  userId: required(),
  type: text().$type<AppNotification['type']>().notNull(),
  text: required(),
  date: required(),
  read: boolean().notNull(),
});
export const appState = pgTable('app_state', {
  key: text().primaryKey(),
  value: jsonb().$type<Database['dayOffset' | 'settledDate']>().notNull(),
});

export const ddl = [
  sql`CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, position integer NOT NULL, name text NOT NULL, bio text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS accounts (id text PRIMARY KEY, position integer NOT NULL, "userId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "providerId" text NOT NULL, "accountId" text NOT NULL, "createdAt" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, position integer NOT NULL, "userId" text NOT NULL, "expiresAt" text NOT NULL, "createdAt" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS tenants (id text PRIMARY KEY, position integer NOT NULL, name text NOT NULL, "openDate" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS memberships ("tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "userId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, role text NOT NULL, PRIMARY KEY ("tenantId", "userId"))`,
  sql`CREATE TABLE IF NOT EXISTS feedback (id text PRIMARY KEY, position integer NOT NULL, "tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "fromUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "toUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, category text NOT NULL, body text NOT NULL, "createdDate" text NOT NULL, "openDate" text NOT NULL, "notifiedDate" text)`,
  sql`CREATE TABLE IF NOT EXISTS notifications (id text PRIMARY KEY, position integer NOT NULL, "userId" text NOT NULL, type text NOT NULL, text text NOT NULL, date text NOT NULL, read boolean NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS bonus_grants (id text PRIMARY KEY, position integer NOT NULL, "tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "feedbackId" text NOT NULL REFERENCES feedback DEFERRABLE INITIALLY DEFERRED, "fromUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "toUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, points integer NOT NULL, "createdDate" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS app_state (key text PRIMARY KEY, value jsonb NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS drafts (id text PRIMARY KEY, position integer NOT NULL, "tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "userId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "toUserId" text, category text NOT NULL, body text NOT NULL, "createdDate" text NOT NULL, "updatedDate" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS actions (id text PRIMARY KEY, position integer NOT NULL, "tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "userId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "feedbackId" text NOT NULL REFERENCES feedback DEFERRABLE INITIALLY DEFERRED, text text NOT NULL, done boolean NOT NULL, "createdDate" text NOT NULL)`,
  sql`CREATE TABLE IF NOT EXISTS thanks (id text PRIMARY KEY, position integer NOT NULL, "tenantId" text NOT NULL REFERENCES tenants DEFERRABLE INITIALLY DEFERRED, "feedbackId" text NOT NULL REFERENCES feedback DEFERRABLE INITIALLY DEFERRED, "fromUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, "toUserId" text NOT NULL REFERENCES users DEFERRABLE INITIALLY DEFERRED, body text NOT NULL, "createdDate" text NOT NULL)`,
];
