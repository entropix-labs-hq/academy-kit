// Встроенный Postgres (PGlite) с заглушкой Supabase Auth: роли anon/authenticated/service_role,
// таблица auth.users и auth.uid(). Поверх накатываются настоящие миграции из supabase/migrations.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const AUTH_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text not null, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- Хранилище Supabase: только то, на что опираются миграции и политики.
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner_id text);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, delete on storage.objects to authenticated;
`;

const MIGRATIONS = join(__dirname, "..", "supabase", "migrations");

/** Свежая база со всеми миграциями. before — остановиться перед миграцией с этим префиксом (для тестов переноса данных). */
export async function freshDb(before?: string) {
  const db = new PGlite();
  await db.exec(AUTH_STUB);
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort()) {
    if (before && f >= before) break;
    await db.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
  }
  return db;
}

/** Накатить одну миграцию по префиксу имени файла. */
export async function migrate(db: Db, prefix: string) {
  const f = readdirSync(MIGRATIONS).find((n) => n.startsWith(prefix) && n.endsWith(".sql"));
  if (!f) throw new Error(`Нет миграции ${prefix}`);
  await db.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
}

export type Db = Awaited<ReturnType<typeof freshDb>>;

/** Выполнить запросы от имени пользователя (как через Data API с его токеном). */
export async function as<T>(db: Db, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(userId ? "set role authenticated" : "set role anon");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

/**
 * Запрос с сервера секретным ключом (роль service_role), как его видит база через Data API:
 * claims с ролью и заголовки запроса. actorId — заголовок x-actor (автор записи).
 */
export async function asService<T>(db: Db, actorId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec("set role service_role");
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ role: "service_role" })]);
  await db.query("select set_config('request.headers', $1, false)", [JSON.stringify(actorId ? { "x-actor": actorId } : {})]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims', '', false)");
    await db.query("select set_config('request.headers', '', false)");
  }
}

/** Пользователь, который пытается подставить чужого автора заголовком. */
export async function asWithHeader<T>(db: Db, userId: string, actorId: string, fn: () => Promise<T>): Promise<T> {
  await db.query("select set_config('request.headers', $1, false)", [JSON.stringify({ "x-actor": actorId })]);
  try {
    return await as(db, userId, fn);
  } finally {
    await db.query("select set_config('request.headers', '', false)");
  }
}
