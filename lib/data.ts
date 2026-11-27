import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { ACADEMY } from "@/academy.config";
import { HAS_PARTNER_BLOCK, asTracks, type TrackKey } from "./content";
import { supabaseServer } from "./supabase/server";
import type { Video } from "./video";
import { badges, certReady, level, localDay, streak } from "./xp";

export type Role = "learner" | "company_admin" | "staff";
export type Me = {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Направления основного курса, их может быть несколько. */
  tracks: TrackKey[];
  daily_goal: number;
  onboarded_at: string | null;
  /** Пароль задан. Пока нет, после входа по ссылке портал просит его задать. */
  password_set: boolean;
  active: boolean;
  company: { id: string; name: string; is_partner: boolean } | null;
};

/** Текущий пользователь или null. Один запрос на рендер. */
export const getMe = cache(async (): Promise<Me | null> => {
  const sb = await supabaseServer();
  const { data: claims } = await sb.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await sb
    .from("profiles")
    .select("id, email, name, role, tracks, daily_goal, onboarded_at, password_set, active, company:companies(id, name, is_partner)")
    .eq("id", uid)
    .maybeSingle();
  if (!data) return null;
  const company = Array.isArray(data.company) ? data.company[0] ?? null : data.company;
  return { ...data, tracks: asTracks(data.tracks), company } as Me;
});

/** Вошедший и приглашённый; иначе на вход или на страницу «нет доступа». */
export async function requireMe(opts: { onboarded?: boolean } = {}) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.active) redirect("/auth/no-access");
  if (!me.password_set) redirect("/auth/set-password");
  if (opts.onboarded !== false && !me.onboarded_at) redirect("/welcome");
  return me;
}

/** Открыт ли партнёрский блок: в курсе он есть, а компания отмечена как партнёр (или это команда академии). */
export const isPartner = (me: Me) => HAS_PARTNER_BLOCK && (me.role === "staff" || !!me.company?.is_partner);
/** Формы «Сообщить об ошибке» и «Предложить доработку». */
export const hasFeedback = (me: Me) => ACADEMY.partner.feedback && isPartner(me);

/** Всё о прогрессе ученика для главной, курса и профиля. Читается через RLS от его имени. */
export const getState = cache(async (me: Me) => {
  const sb = await supabaseServer();
  const [progress, positions, xp, activity, attempts, certs, asked, videos] = await Promise.all([
    sb.from("chapter_progress").select("chapter_key, watched_at").eq("user_id", me.id),
    sb.from("video_positions").select("module_key, position, updated_at").eq("user_id", me.id),
    sb.from("xp_events").select("kind, ref, xp, created_at").eq("user_id", me.id).order("created_at", { ascending: false }),
    sb.from("activity").select("day, seconds").eq("user_id", me.id),
    sb.from("quiz_attempts").select("quiz_key, score, total, passed, created_at").eq("user_id", me.id).order("created_at", { ascending: false }),
    sb.from("certificates").select("number, kind, full_name, issued_at, revoked_at").eq("user_id", me.id),
    sb.from("ai_messages").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    sb.from("videos").select("module_key, provider, src, chapters, duration, vtt, burned_subs"),
  ]);
  const watched = new Set((progress.data ?? []).map((r) => r.chapter_key));
  const passed = new Set((attempts.data ?? []).filter((a) => a.passed).map((a) => a.quiz_key));
  const certList = (certs.data ?? []).filter((c) => !c.revoked_at);
  const certKinds = new Set(certList.map((c) => c.kind));
  const totalXp = (xp.data ?? []).reduce((s, e) => s + e.xp, 0);
  const days = (activity.data ?? []).map((a) => a.day);
  const today = localDay();
  const st = streak(days, today);
  const partner = isPartner(me);
  const videoMap = Object.fromEntries((videos.data ?? []).map((v) => [v.module_key, v as Video])) as Record<string, Video>;
  return {
    watched,
    watchedAt: Object.fromEntries((progress.data ?? []).map((r) => [r.chapter_key, r.watched_at])) as Record<string, string>,
    positions: Object.fromEntries((positions.data ?? []).map((p) => [p.module_key, { position: Number(p.position), at: p.updated_at }])) as Record<string, { position: number; at: string }>,
    xp: totalXp,
    xpEvents: xp.data ?? [],
    level: level(totalXp),
    streak: st,
    todaySeconds: (activity.data ?? []).find((a) => a.day === today)?.seconds ?? 0,
    days,
    attempts: attempts.data ?? [],
    passed,
    certs: certList,
    badges: badges({ watched, passed, bestStreak: st.best, asked: (asked.count ?? 0) > 0, certs: certKinds, partner }),
    videos: videoMap,
    certMain: certReady("main", me.tracks, watched, passed),
    certPartner: partner && HAS_PARTNER_BLOCK ? certReady("partner", [], watched, passed) : null,
  };
});
export type State = Awaited<ReturnType<typeof getState>>;
