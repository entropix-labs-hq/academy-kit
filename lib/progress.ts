import "server-only";
import { CHAPTER, MODULE } from "./content";
import { supabaseAdmin } from "./supabase/admin";
import { XP, localDay, streak } from "./xp";

type Admin = ReturnType<typeof supabaseAdmin>;

/** Начислить опыт один раз за (вид, объект). Возвращает true, если начислено сейчас. */
export async function award(sb: Admin, uid: string, kind: string, ref: string, xp: number) {
  const { data } = await sb.from("xp_events").upsert({ user_id: uid, kind, ref, xp }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true }).select("id");
  return (data?.length ?? 0) > 0;
}

export type Gain = { xp: number; badges: string[] };

/**
 * Пульс плеера: позиция, секунды просмотра за день и главы, которые досмотрены.
 * Главы проверяются по содержанию, секунды ограничены, чтобы нельзя было накрутить цель дня.
 */
export async function recordProgress(uid: string, moduleKey: string, position: number, seconds: number, chapters: string[]): Promise<Gain> {
  const sb = supabaseAdmin();
  const mod = MODULE[moduleKey];
  if (!mod) return { xp: 0, badges: [] };
  const gain: Gain = { xp: 0, badges: [] };
  const day = localDay();

  const pos = await sb.from("video_positions").upsert({ user_id: uid, module_key: moduleKey, position: Math.max(0, position), updated_at: new Date().toISOString() });
  if (pos.error) console.warn(`Прогресс не записан: ${pos.error.code} ${pos.error.message}`);

  const sec = Math.min(Math.max(0, Math.round(seconds)), 30);
  if (sec > 0) {
    const { data: cur } = await sb.from("activity").select("seconds").eq("user_id", uid).eq("day", day).maybeSingle();
    await sb.from("activity").upsert({ user_id: uid, day, seconds: (cur?.seconds ?? 0) + sec });
    if (!cur) {
      const { data: days } = await sb.from("activity").select("day").eq("user_id", uid);
      const st = streak((days ?? []).map((d) => d.day), day);
      for (const n of [3, 7, 30]) if (st.current >= n && (await award(sb, uid, "streak", String(n), n === 7 ? XP.streak7 : 0))) gain.badges.push(`streak:${n}`);
    }
  }

  // Главы засчитываются только у модуля с видео: без ролика «посмотреть» главу нельзя.
  const { data: video } = chapters.length ? await sb.from("videos").select("module_key").eq("module_key", moduleKey).maybeSingle() : { data: null };
  const valid = video ? chapters.filter((k) => CHAPTER[k]?.module === moduleKey) : [];
  if (valid.length) {
    const { data: fresh } = await sb
      .from("chapter_progress")
      .upsert(valid.map((k) => ({ user_id: uid, chapter_key: k })), { onConflict: "user_id,chapter_key", ignoreDuplicates: true })
      .select("chapter_key");
    for (const r of fresh ?? []) if (await award(sb, uid, "chapter", r.chapter_key, XP.chapter)) gain.xp += XP.chapter;
    const { data: all } = await sb.from("chapter_progress").select("chapter_key").eq("user_id", uid);
    const done = new Set((all ?? []).map((r) => r.chapter_key));
    if (mod.chapters.every((c) => done.has(c.key)) && (await award(sb, uid, "module", moduleKey, XP.module))) {
      gain.xp += XP.module;
      gain.badges.push(`module:${moduleKey}`);
    }
  }
  return gain;
}
