// Тестовые данные, чтобы посмотреть академию глазами разных ролей: две компании и учётки на домене .test.
//   npm run seed           — завести (повторный запуск ничего не ломает)
//   npm run seed:clean     — убрать всё тестовое
// Общий пароль учёток берётся из TEST_PASSWORD в .env.local (создаётся сам, если нет).
// В рабочей базе после проверок тестовые данные убирайте.
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { admin, envFile, loadEnv } from "./_env.mjs";

const env = loadEnv();
const sb = await admin();
const COMPANIES = [
  { name: "ТОО «Демо Партнёр»", is_partner: true, country: "Казахстан" },
  { name: "ООО «Демо Клиент»", is_partner: false, country: "Узбекистан" },
];

if (process.argv.includes("--clean")) {
  const { data } = await sb.auth.admin.listUsers({ perPage: 1000 });
  let n = 0;
  for (const u of data?.users ?? []) {
    if (!u.email?.endsWith(".test")) continue;
    const { error } = await sb.auth.admin.deleteUser(u.id);
    if (error) throw error;
    n++;
  }
  await sb.from("invites").delete().like("email", "%.test");
  const { data: co } = await sb.from("companies").delete().in("name", COMPANIES.map((c) => c.name)).select("name");
  console.log(`Удалено учёток: ${n}, компаний: ${co?.length ?? 0}.`);
  process.exit(0);
}

let password = env.TEST_PASSWORD;
if (!password) {
  password = randomBytes(12).toString("base64url");
  appendFileSync(envFile, `\nTEST_PASSWORD=${password}\n`);
  console.log("Пароль тестовых учёток записан в .env.local (TEST_PASSWORD).");
}
const ids = [];
for (const c of COMPANIES) {
  const { data: found } = await sb.from("companies").select("id").eq("name", c.name).maybeSingle();
  if (found) { ids.push(found.id); continue; }
  const { data, error } = await sb.from("companies").insert(c).select("id").single();
  if (error) throw error;
  ids.push(data.id);
}
const [partner, client] = ids;
// Направления (track) берутся из content/tracks.ts; если вы их переименовали, поправьте здесь.
const invites = [
  { email: "staff@academy.test", name: "Команда Тест", company_id: null, role: "staff", track: null },
  { email: "admin@partner.test", name: "Айгерим Админова", company_id: partner, role: "company_admin", track: "admin" },
  { email: "agent@partner.test", name: "Ержан Заявкин", company_id: partner, role: "learner", track: "agent" },
  { email: "head@client.test", name: "Дилноза Руководова", company_id: client, role: "learner", track: null },
];
const { error } = await sb.from("invites").upsert(invites, { onConflict: "email", ignoreDuplicates: true });
if (error) throw error;
const { data: list } = await sb.auth.admin.listUsers({ perPage: 1000 });
const have = new Set((list?.users ?? []).map((u) => u.email));
for (const i of invites) {
  if (have.has(i.email)) continue;
  const { data, error: e } = await sb.auth.admin.createUser({ email: i.email, password, email_confirm: true });
  if (e) throw e;
  await sb.from("profiles").update({ password_set: true }).eq("id", data.user.id);
  console.log(`Учётка: ${i.email} (${i.role})`);
}
console.log("Готово. Вход: вкладка «С паролем», пароль из TEST_PASSWORD в .env.local.");
