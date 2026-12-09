import { PGlite } from '@electric-sql/pglite';
import { getTableColumns, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { actorId } from './auth';
import { initialData } from './domain';
import * as schema from './schema';
import type { Database } from './types';

type Transaction = Parameters<Parameters<PgliteDatabase['transaction']>[0]>[0];
function withoutPosition<Item>({
  position,
  ...item
}: Item & { position: number }) {
  void position;
  return item;
}
async function load(tx: Transaction): Promise<Database> {
  const tenants = (
    await tx.select().from(schema.tenants).orderBy(schema.tenants.position)
  ).map(withoutPosition);
  if (!tenants.length) {
    const data = initialData();
    await save(tx, undefined, rows(data));
    return data;
  }
  const state = Object.fromEntries(
    (await tx.select().from(schema.appState)).map(({ key, value }) => [
      key,
      value,
    ]),
  );
  if (
    typeof state.dayOffset !== 'number' ||
    typeof state.settledDate !== 'string'
  )
    throw Object.assign(new Error('デモ時計を読み込めません。'), {
      status: 500,
    });
  return {
    currentUserId: 'me',
    dayOffset: state.dayOffset,
    settledDate: state.settledDate,
    tenants,
    users: (
      await tx.select().from(schema.users).orderBy(schema.users.position)
    ).map(withoutPosition),
    accounts: (
      await tx.select().from(schema.accounts).orderBy(schema.accounts.position)
    ).map(withoutPosition),
    sessions: (
      await tx.select().from(schema.sessions).orderBy(schema.sessions.position)
    ).map(withoutPosition),
    feedback: (
      await tx.select().from(schema.feedback).orderBy(schema.feedback.position)
    ).map(withoutPosition),
    notifications: (
      await tx
        .select()
        .from(schema.notifications)
        .orderBy(schema.notifications.position)
    ).map(withoutPosition),
    drafts: (
      await tx.select().from(schema.drafts).orderBy(schema.drafts.position)
    ).map(withoutPosition),
    memberships: await tx.select().from(schema.memberships),
    actions: (
      await tx.select().from(schema.actions).orderBy(schema.actions.position)
    ).map(withoutPosition),
    thanks: (
      await tx.select().from(schema.thanks).orderBy(schema.thanks.position)
    ).map(withoutPosition),
    bonusGrants: (
      await tx
        .select()
        .from(schema.bonusGrants)
        .orderBy(schema.bonusGrants.position)
    ).map(withoutPosition),
  };
}
function rows(data: Database) {
  const ordered = <Item>(items: Item[], start = 0) =>
    items.map((item, index) => ({ ...item, position: start + index }));
  return {
    users: ordered(data.users),
    accounts: ordered(data.accounts),
    sessions: ordered(data.sessions),
    tenants: ordered(data.tenants),
    memberships: data.memberships,
    feedback: ordered(data.feedback),
    drafts: ordered(data.drafts),
    actions: ordered(data.actions),
    thanks: ordered(data.thanks),
    bonusGrants: ordered(data.bonusGrants),
    notifications: ordered(data.notifications, -data.notifications.length),
    appState: [
      { key: 'dayOffset', value: data.dayOffset },
      { key: 'settledDate', value: data.settledDate },
    ],
  };
}
type Rows = ReturnType<typeof rows>;
async function sync<Table extends PgTable>(
  tx: Transaction,
  table: Table,
  keys: (keyof Table['$inferInsert'] & string)[],
  before: Table['$inferInsert'][],
  after: Table['$inferInsert'][],
) {
  const keyOf = (row: Table['$inferInsert']) =>
    JSON.stringify(keys.map((key) => row[key]));
  const old = new Map(before.map((row) => [keyOf(row), JSON.stringify(row)]));
  const changed = after.filter((row) => {
    const key = keyOf(row);
    const previous = old.get(key);
    old.delete(key);
    return previous !== JSON.stringify(row);
  });
  const keyColumns = keys.map((key) => sql.identifier(key));
  if (old.size) {
    const removed = before.filter((row) => old.has(keyOf(row)));
    await tx.execute(
      sql`delete from ${table} using jsonb_populate_recordset(null::${table}, ${JSON.stringify(removed)}::jsonb) as removed where ${sql.join(
        keyColumns.map((column) => sql`${table}.${column} = removed.${column}`),
        sql` and `,
      )}`,
    );
  }
  if (changed.length) {
    const updates = Object.values(getTableColumns(table))
      .filter((col) => !keys.some((key) => key === col.name))
      .map(
        (col) =>
          sql`${sql.identifier(col.name)} = excluded.${sql.identifier(col.name)}`,
      );
    await tx.execute(
      sql`insert into ${table} select * from jsonb_populate_recordset(null::${table}, ${JSON.stringify(changed)}::jsonb) on conflict (${sql.join(keyColumns, sql`, `)}) ${updates.length ? sql`do update set ${sql.join(updates, sql`, `)}` : sql`do nothing`}`,
    );
  }
}
async function save(tx: Transaction, before: Rows | undefined, after: Rows) {
  await sync(tx, schema.users, ['id'], before?.users ?? [], after.users);
  await sync(
    tx,
    schema.accounts,
    ['id'],
    before?.accounts ?? [],
    after.accounts,
  );
  await sync(
    tx,
    schema.sessions,
    ['token'],
    before?.sessions ?? [],
    after.sessions,
  );
  await sync(tx, schema.tenants, ['id'], before?.tenants ?? [], after.tenants);
  await sync(tx, schema.drafts, ['id'], before?.drafts ?? [], after.drafts);
  await sync(
    tx,
    schema.memberships,
    ['tenantId', 'userId'],
    before?.memberships ?? [],
    after.memberships,
  );
  await sync(
    tx,
    schema.feedback,
    ['id'],
    before?.feedback ?? [],
    after.feedback,
  );
  await sync(tx, schema.actions, ['id'], before?.actions ?? [], after.actions);
  await sync(tx, schema.thanks, ['id'], before?.thanks ?? [], after.thanks);
  await sync(
    tx,
    schema.bonusGrants,
    ['id'],
    before?.bonusGrants ?? [],
    after.bonusGrants,
  );
  await sync(
    tx,
    schema.notifications,
    ['id'],
    before?.notifications ?? [],
    after.notifications,
  );
  await sync(
    tx,
    schema.appState,
    ['key'],
    before?.appState ?? [],
    after.appState,
  );
}
async function connect() {
  const dir = process.env.PEERPOST_DATA_DIR;
  const client = new PGlite(
    dir === 'memory://' ? undefined : dir || './.pglite',
  );
  const db = drizzle(client);
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`CREATE SCHEMA IF NOT EXISTS peerpost`);
      await tx.execute(sql`SET search_path TO peerpost`);
      for (const statement of schema.ddl) await tx.execute(statement);
    });
    return db;
  } catch (error) {
    await client.close();
    throw error;
  }
}
declare global {
  var __peerpostConnection: ReturnType<typeof connect> | undefined;
}
export async function transact<Result>(operation: (data: Database) => Result) {
  const db = await (globalThis.__peerpostConnection ??= connect().catch(
    (error) => {
      globalThis.__peerpostConnection = undefined;
      throw error;
    },
  ));
  return db.transaction(async (tx) => {
    const data = await load(tx);
    const actor = actorId();
    if (actor !== undefined) data.currentUserId = actor ?? '';
    const before = structuredClone(rows(data));
    const result = operation(data);
    await save(tx, before, rows(data));
    return result;
  });
}
export async function closeDatabase() {
  const db = await globalThis.__peerpostConnection;
  await db?.$client.close();
  globalThis.__peerpostConnection = undefined;
}
