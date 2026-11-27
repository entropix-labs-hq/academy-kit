// Первый вход в пустую академию: заводит приглашение для команды академии (роль staff) и выдаёт ссылку.
//   npm run admin:create -- you@company.com "Имя Фамилия"
// Ссылка одноразовая и действует 24 часа. По ней человек задаёт пароль и попадает в раздел «Управление».
// Ссылку печатает только в терминал: не пересылайте её в чаты.
import { admin, loadEnv } from "./_env.mjs";

const [email, ...nameParts] = process.argv.slice(2);
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Нужно: npm run admin:create -- почта@компании "Имя Фамилия"');
const name = nameParts.join(" ").trim();
const env = loadEnv();
const sb = await admin();
const mail = email.toLowerCase();

const { error } = await sb.from("invites").upsert({ email: mail, name, role: "staff", company_id: null });
if (error) throw new Error(`Не удалось сохранить приглашение: ${error.message}. Миграции применены?`);

// Человек уже входил раньше под другой ролью: делаем его командой академии.
const { data: existing } = await sb.from("profiles").select("id, role").eq("email", mail).maybeSingle();
if (existing && existing.role !== "staff") await sb.from("profiles").update({ role: "staff", company_id: null, active: true }).eq("id", existing.id);

let res = await sb.auth.admin.generateLink({ type: "invite", email: mail });
if (res.error) res = await sb.auth.admin.generateLink({ type: "recovery", email: mail });
if (res.error || !res.data?.properties?.hashed_token) throw new Error(`Ссылка не создалась: ${res.error?.message ?? "нет токена"}`);
const base = (process.env.APP_URL || env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const type = res.data.properties.verification_type === "invite" ? "invite" : "recovery";
const p = new URLSearchParams({ token_hash: res.data.properties.hashed_token, type });
console.log(`Приглашение для ${mail} (команда академии) готово.`);
console.log(`Откройте ссылку и задайте пароль: ${base}/auth/confirm?${p}`);
