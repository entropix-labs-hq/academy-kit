"use server";
import { ACADEMY } from "@/academy.config";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MODULE, TRACKS, asTracks, isTrack, tracksTitle } from "@/lib/content";
import { getMe, getState, hasFeedback, isPartner, requireMe } from "@/lib/data";
import { env } from "@/lib/env";
import { inviteMail, sendMail } from "@/lib/email";
import { makeLink } from "@/lib/links";
import { award } from "@/lib/progress";
import { QUIZZES, grade } from "@/lib/quiz";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { parseChapters, youtubeId } from "@/lib/video";
import { XP } from "@/lib/xp";

export type ActionState = { error?: string; info?: string; link?: string; ok?: boolean };

/** Первый вход: направления, цель на день, имя. */
export async function finishOnboarding(form: FormData) {
  const me = await requireMe({ onboarded: false });
  const tracks = asTracks(form.getAll("track"));
  const goal = Number(form.get("goal"));
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  if (!tracks.length) return;
  const sb = await supabaseServer();
  await sb
    .from("profiles")
    .update({ tracks, daily_goal: [5, 10, 15, 20].includes(goal) ? goal : 10, onboarded_at: new Date().toISOString(), ...(name ? { name } : {}) })
    .eq("id", me.id);
  redirect(form.get("start") === "video" ? "/m/m1" : "/");
}

export async function updateProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireMe();
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const tracks = asTracks(form.getAll("track"));
  const goal = Number(form.get("goal"));
  if (!name) return { error: "Напишите имя и фамилию: они попадут в сертификат." };
  if (!tracks.length) return { error: "Отметьте хотя бы одно направление." };
  const sb = await supabaseServer();
  const { error } = await sb.from("profiles").update({ name, tracks, daily_goal: [5, 10, 15, 20].includes(goal) ? goal : me.daily_goal }).eq("id", me.id);
  if (error) return { error: "Не удалось сохранить. Попробуйте ещё раз." };
  revalidatePath("/", "layout");
  return { ok: true, info: "Сохранено." };
}

/** Проверка теста на сервере. Попытка и опыт пишутся сервисным ключом: ученик не может записать их сам. */
export type QuizResult = { error: string } | { score: number; total: number; passed: boolean; pass: number; review: string[]; wrong: string[]; xp: number };

export async function submitQuiz(key: string, answers: Record<string, number>): Promise<QuizResult> {
  const me = await requireMe();
  const q = QUIZZES[key as "main" | "partner"];
  if (!q) return { error: "Нет такого теста." };
  if (q.key === "partner" && !isPartner(me)) return { error: `Этот тест только для ${ACADEMY.partner.teams}.` };
  const r = grade(q, answers);
  const admin = supabaseAdmin();
  await admin.from("quiz_attempts").insert({ user_id: me.id, quiz_key: q.key, answers, score: r.score, total: r.total, passed: r.passed });
  let xp = 0;
  if (r.passed && (await award(admin, me.id, "quiz", q.key, XP.quiz))) xp = XP.quiz;
  revalidatePath("/", "layout");
  return { score: r.score, total: r.total, passed: r.passed, pass: q.pass, review: r.review, wrong: r.wrong, xp };
}

/** Выдача сертификата: сервер сам проверяет главы и тест. Номер идёт по порядку в своём виде и году. */
export async function issueCertificate(kind: "main" | "partner"): Promise<ActionState> {
  const me = await requireMe();
  if (kind === "partner" && !isPartner(me)) return { error: `Этот сертификат только для ${ACADEMY.partner.teams}.` };
  if (!me.name.trim()) return { error: "Укажите имя и фамилию в профиле: они печатаются в сертификате." };
  const s = await getState(me);
  const r = kind === "main" ? s.certMain : s.certPartner;
  if (!r?.ready) return { error: r?.left.length ? `Осталось посмотреть глав: ${r.left.length}.` : "Сначала сдайте тест." };
  const admin = supabaseAdmin();
  const { data: existing } = await admin.from("certificates").select("number").eq("user_id", me.id).eq("kind", kind).maybeSingle();
  if (existing) return { ok: true };
  for (let i = 0; i < 3; i++) {
    const { data: number } = await admin.rpc("next_certificate_number", { cert_kind: kind, cert_prefix: ACADEMY.certPrefix });
    const { error } = await admin.from("certificates").insert({
      number,
      kind,
      user_id: me.id,
      full_name: me.name.trim(),
      company_name: me.company?.name ?? "",
      track: kind === "main" && me.tracks.length ? tracksTitle(me.tracks) : kind === "partner" ? ACADEMY.partner.block : null,
    });
    if (!error) {
      await award(admin, me.id, "cert", kind, XP.certificate);
      revalidatePath("/", "layout");
      return { ok: true };
    }
  }
  return { error: "Не удалось выдать сертификат. Попробуйте ещё раз." };
}

/** Приглашение: администратор компании зовёт учеников к себе, команда академии зовёт кого угодно. Права проверяет база. */
export async function invite(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireMe();
  if (me.role === "learner") return { error: "Приглашать может администратор компании." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const track = String(form.get("track") ?? "");
  const role = me.role === "staff" ? String(form.get("role") ?? "learner") : "learner";
  const company_id = me.role === "staff" ? String(form.get("company") ?? "") || null : me.company?.id ?? null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Проверьте адрес почты: в нём должна быть @." };
  if (!["learner", "company_admin", "staff"].includes(role)) return { error: "Неизвестная роль." };
  if (role !== "staff" && !company_id) return { error: "Выберите компанию." };
  const sb = await supabaseServer();
  const { data: already } = await sb.from("profiles").select("id").eq("email", email).maybeSingle();
  if (already) return { error: "Этот человек уже учится в академии." };
  const { error } = await sb.from("invites").upsert({ email, name, company_id: role === "staff" ? null : company_id, role, track: isTrack(track) && TRACKS[track].block === 1 ? track : null, invited_by: me.id });
  if (error) return { error: "Не получилось сохранить приглашение. Проверьте права и попробуйте ещё раз." };
  const link = await makeLink(email, "invite");
  if (!link) return { error: "Приглашение сохранено, но ссылку создать не удалось. Попросите человека войти по ссылке на странице входа." };
  const { data: company } = company_id ? await sb.from("companies").select("name").eq("id", company_id).maybeSingle() : { data: null };
  const sent = await sendMail(inviteMail(email, link, company?.name ?? ""));
  revalidatePath("/team");
  revalidatePath("/admin");
  if (sent) return { ok: true, info: `Приглашение отправлено на ${email}.` };
  return env.showLinks() ? { ok: true, info: "Почта не подключена. Ссылка приглашения для проверки:", link } : { ok: true, info: "Приглашение сохранено. Письмо не ушло: человек может войти по ссылке на странице входа." };
}

export async function cancelInvite(email: string) {
  const me = await requireMe();
  if (me.role === "learner") return;
  const sb = await supabaseServer();
  await sb.from("invites").delete().eq("email", email);
  revalidatePath("/team");
  revalidatePath("/admin");
}

/** Формы Партнёров: ошибка (где, шаги, ожидание, результат, обход, приоритет) и доработка (как сейчас, как хочется, польза). */
export async function sendFeedback(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireMe();
  if (!hasFeedback(me)) return { error: `Формы доступны для ${ACADEMY.partner.teams}.` };
  const kind = form.get("kind") === "idea" ? "idea" : "bug";
  const pick = (k: string) => String(form.get(k) ?? "").trim().slice(0, 4000);
  const fields = kind === "bug" ? { where: pick("where"), steps: pick("steps"), expected: pick("expected"), actual: pick("actual"), workaround: pick("workaround") } : { now: pick("now"), want: pick("want"), benefit: pick("benefit") };
  const empty = Object.entries(fields).filter(([k, v]) => !v && k !== "workaround");
  if (empty.length) return { error: "Заполните все поля: так ошибку исправят без уточняющих вопросов." };
  if (/пароль|password/i.test(Object.values(fields).join(" ")) && /[:=]\s*\S{6,}/.test(Object.values(fields).join(" ")))
    return { error: "Похоже, в тексте есть пароль. Уберите его: пароли не присылаем никому." };
  const priority = kind === "bug" ? String(form.get("priority") ?? "P3") : null;
  const sb = await supabaseServer();
  const { error } = await sb.from("feedback").insert({ kind, fields, priority: priority && ["P1", "P2", "P3", "P4"].includes(priority) ? priority : null });
  if (error) return { error: "Не удалось отправить. Попробуйте ещё раз." };
  revalidatePath("/feedback");
  return { ok: true, info: kind === "bug" ? (priority === "P1" ? "Отчёт отправлен. При P1 сразу позвоните в поддержку." : "Отчёт отправлен. Ответим в срок по приоритету.") : "Предложение отправлено. Разберём на еженедельной встрече." };
}

// Команда академии: компании, видео, статусы форм.
async function requireStaff() {
  const me = await getMe();
  if (!me?.active || me.role !== "staff") redirect("/");
  return me;
}

export async function createCompany(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Напишите название компании." };
  const sb = await supabaseServer();
  const { error } = await sb.from("companies").insert({ name, country: String(form.get("country") ?? ""), is_partner: form.get("partner") === "on" });
  if (error) return { error: "Не удалось сохранить компанию." };
  revalidatePath("/admin");
  return { ok: true, info: `Компания «${name}» добавлена.` };
}

export async function togglePartner(id: string, value: boolean) {
  await requireStaff();
  const sb = await supabaseServer();
  await sb.from("companies").update({ is_partner: value }).eq("id", id);
  revalidatePath("/admin");
}

/** Видео модуля: ссылка YouTube или путь к файлу, главы из chapters.txt, субтитры VTT. */
export async function saveVideo(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireStaff();
  const moduleKey = String(form.get("module") ?? "");
  const m = MODULE[moduleKey];
  if (!m) return { error: "Выберите модуль." };
  const source = String(form.get("source") ?? "").trim();
  const id = youtubeId(source);
  const provider = id ? "youtube" : source.startsWith("/") || /^https?:\/\/.+\.(mp4|webm)(\?|$)/.test(source) ? "file" : null;
  if (!provider) return { error: "Вставьте ссылку на YouTube или путь к файлу MP4." };
  const chapters = parseChapters(m.chapters, String(form.get("chapters") ?? ""));
  if (!chapters.length) return { error: "Не нашёл главы. Вставьте содержимое chapters.txt: строки вида «0:46 2. Главный экран»." };
  const file = form.get("vtt");
  let vtt = String(form.get("vtt_text") ?? "");
  if (file instanceof File && file.size) vtt = await file.text();
  if (vtt && !vtt.trimStart().startsWith("WEBVTT")) return { error: "Файл субтитров должен быть в формате VTT." };
  const duration = Number(String(form.get("duration") ?? "").replace(",", ".")) || 0;
  const outro = String(form.get("chapters") ?? "").match(/^(\d+:\d{2})\s+Что дальше/m);
  const toSec = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
  const sb = await supabaseServer();
  const { error } = await sb.from("videos").upsert({
    module_key: moduleKey,
    provider,
    src: id ?? source,
    chapters,
    duration: duration || (outro ? toSec(outro[1]) : chapters.at(-1)!.start + 120),
    // Новый VTT не приложили: субтитры остаются прежними.
    ...(vtt ? { vtt } : {}),
    burned_subs: form.get("burned") === "on",
    updated_at: new Date().toISOString(),
    updated_by: me.id,
  });
  if (error) return { error: "Не удалось сохранить видео." };
  revalidatePath("/", "layout");
  return { ok: true, info: `Видео модуля сохранено: ${chapters.length} глав.` };
}

export async function setFeedbackStatus(id: string, status: string) {
  await requireStaff();
  if (!["new", "accepted", "done", "rejected"].includes(status)) return;
  const sb = await supabaseServer();
  await sb.from("feedback").update({ status }).eq("id", id);
  revalidatePath("/admin");
}
