import "server-only";
import { ACADEMY } from "@/academy.config";
import { env } from "./env";

export type Mail = { to: string; subject: string; html: string; text: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Письмо через Resend. Ошибка отправки не ломает действие: в лог только код ответа, без адреса. */
export async function sendMail(mail: Mail): Promise<boolean> {
  const key = env.resendKey();
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.mailFrom(), to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) {
      // Текст ошибки Resend без адресов: нужен, чтобы понять причину отказа (домен, ключ, лимит).
      const body = (await res.json().catch(() => ({}))) as { message?: string; name?: string };
      console.warn(`Resend ответил ${res.status}: ${body.name ?? ""} ${(body.message ?? "").replace(/\S+@\S+/g, "<адрес>").slice(0, 200)}`);
    }
    return res.ok;
  } catch {
    console.warn("Resend недоступен");
    return false;
  }
}

function layout(title: string, body: string, button: { href: string; label: string }) {
  return `<!doctype html><html lang="${ACADEMY.lang}"><body style="margin:0;background:#f4f3ef;font:16px/1.55 'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#17181b">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<div style="margin-bottom:20px"><img src="${env.appUrl()}/brand/logo-96.png" width="32" height="32" alt="" style="border-radius:7px;vertical-align:middle"> <span style="font:700 20px/1 Geologica,'IBM Plex Sans',system-ui,sans-serif;color:${ACADEMY.colors.accent};vertical-align:middle">${esc(ACADEMY.logo.word)}</span> <span style="color:#5d5f66;font-size:15px;vertical-align:middle">${esc(ACADEMY.logo.sub)}</span></div>
<div style="background:#fff;border:1px solid #e4e2dc;border-radius:14px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${body}
<p style="margin:24px 0 4px"><a href="${esc(button.href)}" style="display:inline-block;background:${ACADEMY.colors.accent};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">${esc(button.label)}</a></p></div>
<p style="color:#5d5f66;font-size:13px;margin-top:16px">${esc(ACADEMY.org)}. Письмо отправлено автоматически, отвечать на него не нужно.</p>
</div></body></html>`;
}

export function inviteMail(to: string, link: string, company: string) {
  return {
    to,
    subject: `Приглашение: ${ACADEMY.name}`,
    html: layout(
      `Вас пригласили: ${ACADEMY.name}`,
      `<p>Здесь короткие видео о работе в ${esc(ACADEMY.productIn)}${company ? ` для команды «${esc(company)}»` : ""}: ролики по вашей роли, тест и сертификат ${esc(ACADEMY.org)}.</p><p>Нажмите кнопку и задайте пароль. Ссылка действует 24 часа.</p>`,
      { href: link, label: "Принять приглашение" },
    ),
    text: `Вас пригласили: ${ACADEMY.name}. Принять приглашение и задать пароль: ${link}`,
  };
}

export function loginMail(to: string, link: string, kind: "magiclink" | "recovery") {
  const reset = kind === "recovery";
  return {
    to,
    subject: reset ? `Новый пароль: ${ACADEMY.name}` : `Вход: ${ACADEMY.name}`,
    html: layout(reset ? "Задайте новый пароль" : "Вход по ссылке", `<p>${reset ? "Вы попросили сменить пароль." : "Вы попросили войти по ссылке."} Если это были не вы, просто удалите письмо. Ссылка действует 1 час.</p>`, {
      href: link,
      label: reset ? "Задать пароль" : "Войти",
    }),
    text: `${reset ? "Задать новый пароль" : "Войти в академию"}: ${link}`,
  };
}
