// Переменные окружения. Значения задаются в Vercel и в .env.local, в коде их нет.
import { ACADEMY } from "@/academy.config";

function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Не задана переменная окружения ${name}`);
  return value;
}

export const env = {
  supabaseUrl: () => need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseKey: () => need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  // Своё имя, а не SUPABASE_SECRET_KEY: глобальная переменная от другого проекта на машине разработки перебила бы .env.local.
  supabaseSecret: () => need("ACADEMY_SUPABASE_SECRET_KEY", process.env.ACADEMY_SUPABASE_SECRET_KEY),
  appUrl: () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  resendKey: () => process.env.RESEND_API_KEY || "",
  mailFrom: () => process.env.MAIL_FROM || `${ACADEMY.name} <onboarding@resend.dev>`,
  /** Ключ Claude API. Пусто: помощник показывает, что недоступен. Своё имя по той же причине, что и у ключа Supabase. */
  anthropicKey: () => process.env.ACADEMY_ANTHROPIC_API_KEY || "",
  /** Сколько вопросов помощнику в сутки на человека. */
  aiDailyLimit: () => Number(process.env.AI_DAILY_LIMIT || ACADEMY.aiDailyLimit),
  /** Локально без почты ссылка приглашения показывается на экране. В рабочей версии никогда. */
  showLinks: () => process.env.NODE_ENV !== "production",
};
