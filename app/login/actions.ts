"use server";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { inviteMail, loginMail, sendMail } from "@/lib/email";
import { makeLink } from "@/lib/links";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type FormState = { error?: string; info?: string; link?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!EMAIL.test(email) || !password) return { error: "Введите почту и пароль." };
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "Почта или пароль не подходят. Можно войти по ссылке из письма." };
  // Вошёл с паролем, значит пароль задан (на случай учёток, заведённых до отметки).
  await supabaseAdmin().from("profiles").update({ password_set: true }).eq("id", data.user.id);
  redirect("/");
}

/** Ссылка входа или сброса пароля. Ответ всегда одинаковый: по нему нельзя узнать, кто учится в академии. */
export async function sendLink(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const kind = form.get("kind") === "recovery" ? "recovery" : "magiclink";
  if (!EMAIL.test(email)) return { error: "Проверьте адрес почты: в нём должна быть @." };
  const answer: FormState = { info: "Если этот адрес есть в академии, письмо со ссылкой придёт в течение пары минут. Проверьте и папку «Спам»." };
  const admin = supabaseAdmin();
  const { data: person } = await admin.from("profiles").select("id, active, company:companies(name)").eq("email", email).maybeSingle();
  let link: string | null = null;
  // Учётка появляется уже при отправке приглашения. Кто ни разу не входил, получает приглашение
  // со страницей пароля, а не обычную ссылку входа.
  const firstTime = person?.active ? !(await admin.auth.admin.getUserById(person.id)).data.user?.last_sign_in_at : false;
  if (person?.active && firstTime) {
    link = await makeLink(email, "recovery");
    const company = (Array.isArray(person.company) ? person.company[0] : person.company) as { name: string } | null;
    if (link) await sendMail(inviteMail(email, link, company?.name ?? ""));
  } else if (person?.active) {
    link = await makeLink(email, kind);
    if (link) await sendMail(loginMail(email, link, kind));
  } else if (!person) {
    const { data: invite } = await admin.from("invites").select("company:companies(name)").eq("email", email).maybeSingle();
    if (invite) {
      link = await makeLink(email, "invite");
      const company = (Array.isArray(invite.company) ? invite.company[0] : invite.company) as { name: string } | null;
      if (link) await sendMail(inviteMail(email, link, company?.name ?? ""));
    }
  }
  // Локально без почты ссылка показывается на экране, чтобы проверить вход.
  return env.showLinks() && link ? { ...answer, link } : answer;
}
