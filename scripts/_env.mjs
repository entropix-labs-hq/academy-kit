// Общее для скриптов: переменные из .env.local и клиент Supabase с секретным ключом.
// Значения ключей скрипты не печатают.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const root = join(import.meta.dirname, "..");
export const envFile = join(root, ".env.local");

export function loadEnv() {
  if (!existsSync(envFile)) throw new Error("Нет .env.local. Скопируйте .env.example в .env.local и заполните (см. SETUP.md).");
  return Object.fromEntries(
    readFileSync(envFile, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trimStart().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
  );
}

export async function admin() {
  const env = loadEnv();
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "ACADEMY_SUPABASE_SECRET_KEY"]) if (!env[k]) throw new Error(`В .env.local не задана ${k}`);
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.ACADEMY_SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
}
