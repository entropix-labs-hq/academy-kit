import "server-only";
import { env } from "./env";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Одноразовая ссылка входа для письма. Только на сервере.
 * Ведёт на нашу страницу с кнопкой: почтовые сканеры не «съедят» токен.
 */
export async function makeLink(email: string, type: "invite" | "magiclink" | "recovery") {
  const admin = supabaseAdmin();
  let res = await admin.auth.admin.generateLink({ type, email });
  // Приглашённый уже есть в Auth (например, приглашение отправили повторно): даём ссылку входа.
  if (res.error && type === "invite") res = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (res.error || !res.data?.properties?.hashed_token) return null;
  const p = new URLSearchParams({ token_hash: res.data.properties.hashed_token, type: res.data.properties.verification_type });
  return `${env.appUrl()}/auth/confirm?${p}`;
}
