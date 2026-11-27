import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

/**
 * Сервисный клиент поверх RLS. Только для: ссылок входа и приглашений, записи прогресса, опыта,
 * попыток тестов и сертификатов после серверной проверки, учёта вопросов помощнику.
 * Кто пишет, всегда берётся из сессии (getClaims), а не из запроса.
 */
export function supabaseAdmin() {
  return createClient(env.supabaseUrl(), env.supabaseSecret(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
