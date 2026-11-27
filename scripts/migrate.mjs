// Применяет миграции из supabase/migrations по порядку. Уже применённые пропускает.
//   npm run db:migrate
// Нужна SUPABASE_DB_URL в .env.local: Supabase → Connect → Session pooler (строка postgresql://…, с паролем базы).
// Без неё миграцию можно вставить в Supabase → SQL Editor и нажать Run: результат тот же.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { loadEnv, root } from "./_env.mjs";

const env = loadEnv();
if (!env.SUPABASE_DB_URL) throw new Error("В .env.local нет SUPABASE_DB_URL. Добавьте её или примените миграции через SQL Editor.");
const client = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(
    "create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, name text, statements text[])",
  );
  const done = new Set((await client.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const dir = join(root, "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    const version = f.split("_")[0];
    if (done.has(version)) continue;
    const sql = readFileSync(join(dir, f), "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)", [version, f.slice(version.length + 1, -4)]);
      await client.query("commit");
      console.log(`Применена: ${f}`);
      n++;
    } catch (e) {
      await client.query("rollback");
      throw new Error(`Миграция ${f} не применилась: ${e.message}`);
    }
  }
  console.log(n ? `Готово, применено: ${n}.` : "Новых миграций нет.");
} finally {
  await client.end();
}
