// Содержание академии: модули и главы из content/course.md (собраны в content/academy.json), направления по ролям.
import { ACADEMY } from "@/academy.config";
import data from "@/content/academy.json";
import { TRACK_LIST } from "@/content/tracks";

export type Chapter = {
  key: string; // m1.3, b.2
  code: string; // 1.3, П2
  n: number;
  title: string;
  est: number | null; // оценка длительности из файла курса, секунды
  screen: string;
  voice: string;
  extra: string[];
  memo: string[];
};
export type Module = { key: string; block: 1 | 2; n: number; title: string; summary: string; chapters: Chapter[] };

export const MODULES = data.modules as Module[];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.key, m])) as Record<string, Module>;
export const CHAPTER = Object.fromEntries(MODULES.flatMap((m) => m.chapters.map((c) => [c.key, { ...c, module: m.key }]))) as Record<
  string,
  Chapter & { module: string }
>;

/** Есть ли в курсе партнёрский блок (модуль «b»). Нет: портал прячет всё, что с ним связано. */
export const HAS_PARTNER_BLOCK = !!MODULE.b;
export const PARTNER_CHAPTERS = HAS_PARTNER_BLOCK ? MODULE.b.chapters.map((c) => c.key) : [];
export const FIRST_CHAPTERS = MODULE.m1.chapters.map((c) => c.key);

export function moduleLead(m: Module) {
  return m.summary;
}

export type TrackKey = keyof typeof TRACK_LIST | "partner";
type Track = { title: string; who: string; modules: string[]; extra: string[]; block: 1 | 2 };

/** Направления блока 1 из content/tracks.ts и «partner»: партнёрский блок для отмеченных компаний. */
export const TRACKS = {
  ...Object.fromEntries(Object.entries(TRACK_LIST).map(([k, t]) => [k, { ...t, block: 1 as const }])),
  partner: { title: ACADEMY.partner.block, who: ACADEMY.partner.teams, modules: HAS_PARTNER_BLOCK ? ["b"] : [], extra: [], block: 2 as const },
} as unknown as Record<TrackKey, Track>;
export const BLOCK1_TRACKS = (Object.keys(TRACKS) as TrackKey[]).filter((k) => TRACKS[k].block === 1);
export const isTrack = (v: unknown): v is TrackKey => typeof v === "string" && Object.hasOwn(TRACKS, v);

/** Главы, которые нужно посмотреть для направления, по порядку модулей. Модуль 1 входит в каждое направление блока 1. */
export function trackChapters(track: TrackKey): string[] {
  const t = TRACKS[track];
  const mods = t.block === 1 && !t.modules.includes("m1") ? ["m1", ...t.modules] : t.modules;
  const keys = [...mods.filter((m) => MODULE[m]).flatMap((m) => MODULE[m].chapters.map((c) => c.key)), ...t.extra.filter((k) => CHAPTER[k])];
  return [...new Set(keys)].sort((a, b) => order(a) - order(b));
}
const ORDER = Object.fromEntries(MODULES.flatMap((m) => m.chapters.map((c) => c.key)).map((k, i) => [k, i]));
export const order = (key: string) => ORDER[key] ?? 1e6;

/** Главы для нескольких направлений сразу: объединение без повторов, по порядку курса. */
export function tracksChapters(tracks: TrackKey[]): string[] {
  return [...new Set(tracks.filter((t) => TRACKS[t]?.block === 1).flatMap((t) => trackChapters(t)))].sort((a, b) => order(a) - order(b));
}

/** Модули направления: целые и те, из которых берутся отдельные главы. */
export function trackModules(tracks: TrackKey | TrackKey[]): string[] {
  const keys = Array.isArray(tracks) ? tracksChapters(tracks) : trackChapters(tracks);
  return [...new Set(keys.map((k) => CHAPTER[k].module))];
}

export const tracksTitle = (tracks: TrackKey[]) => tracks.map((t) => TRACKS[t].title).join(", ");
export const asTracks = (v: unknown): TrackKey[] => (Array.isArray(v) ? v.filter((t): t is TrackKey => isTrack(t) && TRACKS[t].block === 1) : []);

export { fmtTime } from "./video";

export const chapterMap = () => Object.fromEntries(Object.entries(CHAPTER).map(([k, c]) => [k, { code: c.code, title: c.title, module: c.module }]));

export function minutesWord(n: number) {
  const m = n % 10, h = n % 100;
  if (m === 1 && h !== 11) return "минута";
  if (m >= 2 && m <= 4 && (h < 12 || h > 14)) return "минуты";
  return "минут";
}
