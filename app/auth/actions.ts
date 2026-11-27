"use server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import type { FormState } from "../login/actions";

const TYPES: EmailOtpType[] = ["invite", "magiclink", "recovery", "email", "signup"];

/** Токен из письма проверяется только по нажатию кнопки, а не при открытии страницы. */
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const token_hash = String(form.get("token_hash") ?? "");
  const type = String(form.get("type") ?? "") as EmailOtpType;
  if (!token_hash || !TYPES.includes(type)) return { error: "Ссылка повреждена. Запросите новую на странице входа." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.verifyOtp({ token_hash, type });
  if (error) return { error: "Ссылка устарела или уже использована. Запросите новую на странице входа." };
  redirect(type === "invite" || type === "recovery" ? "/auth/set-password" : "/");
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (password.length < 10) return { error: "Пароль должен быть не короче 10 символов." };
  if (password !== String(form.get("repeat") ?? "")) return { error: "Пароли не совпадают." };
  const sb = await supabaseServer();
  const { data: claims } = await sb.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { error: "Сессия истекла. Запросите новую ссылку на странице входа." };
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: error.code === "weak_password" ? "Пароль слишком простой. Возьмите длиннее или добавьте цифры." : "Не удалось сохранить пароль. Попробуйте ещё раз." };
  if (name) await sb.from("profiles").update({ name: name.slice(0, 120) }).eq("id", uid);
  await supabaseAdmin().from("profiles").update({ password_set: true }).eq("id", uid);
  redirect("/");
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}
