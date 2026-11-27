// Опыт, уровни, серия дней и бейджи. Чистые функции: считаются из записей базы, без своего состояния.
import { ACADEMY } from "@/academy.config";
import { FIRST_CHAPTERS, HAS_PARTNER_BLOCK, MODULES, PARTNER_CHAPTERS, tracksChapters, type TrackKey } from "./content";

export const XP = { chapter: 10, module: 50, quiz: 100, streak7: 50, firstQuestion: 10, certificate: 100 } as const;

export const LEVELS = ACADEMY.levels.map((l, i) => ({ n: i + 1, name: l.name, from: l.from }));

export function level(xp: number) {
  const cur = [...LEVELS].reverse().find((l) => xp >= l.from)!;
  const next = LEVELS.find((l) => l.from > xp) ?? null;
  const pct = next ? Math.round(((xp - cur.from) / (next.from - cur.from)) * 100) : 100;
  return { ...cur, next, pct, toNext: next ? next.from - xp : 0 };
}

/** Дата в часовом поясе академии (ACADEMY.timeZone): серия считается по местным дням. */
export function localDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ACADEMY.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Начало местного дня в ISO (UTC): для дневного лимита вопросов помощнику. */
export function dayStartIso(day = localDay()) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: ACADEMY.timeZone, timeZoneName: "longOffset" }).formatToParts(new Date(day + "T12:00:00Z")).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const off = name.replace("GMT", "") || "Z";
  return new Date(Date.parse(`${day}T00:00:00${off}`)).toISOString();
}

const prevDay = (day: string) => new Date(Date.parse(day + "T00:00:00Z") - 86400_000).toISOString().slice(0, 10);

/** Серия: подряд идущие дни с занятием, заканчивая сегодня или вчера (сегодня ещё можно успеть). */
export function streak(days: string[], today = localDay()) {
  const set = new Set(days);
  let d = set.has(today) ? today : prevDay(today);
  if (!set.has(d)) return { current: 0, today: false, best: best(days) };
  let n = 0;
  while (set.has(d)) { n++; d = prevDay(d); }
  return { current: n, today: set.has(today), best: Math.max(n, best(days)) };
}

function best(days: string[]) {
  const s = [...new Set(days)].sort();
  let b = 0, run = 0, last = "";
  for (const d of s) { run = last && prevDay(d) === last ? run + 1 : 1; b = Math.max(b, run); last = d; }
  return b;
}

export type Badge = { key: string; title: string; hint: string; earned: boolean; kind: "module" | "quiz" | "streak" | "ai" | "cert" };

/** Бейджи из фактов: просмотренные главы, сданные тесты, серия, вопрос помощнику, сертификаты. */
export function badges(f: { watched: Set<string>; passed: Set<string>; bestStreak: number; asked: boolean; certs: Set<string>; partner: boolean }): Badge[] {
  const list: Badge[] = [];
  const partner = f.partner && HAS_PARTNER_BLOCK;
  for (const m of MODULES) {
    if (m.block === 2 && !partner) continue;
    const done = m.chapters.every((c) => f.watched.has(c.key));
    list.push({ key: `module:${m.key}`, kind: "module", title: m.title, hint: m.block === 2 ? `Посмотреть ${ACADEMY.partner.block.toLowerCase()} целиком` : `Модуль ${m.n} целиком`, earned: done });
  }
  list.push({ key: "quiz:main", kind: "quiz", title: ACADEMY.main.badge, hint: "Сдать аттестацию основного курса", earned: f.passed.has("main") });
  if (partner) list.push({ key: "quiz:partner", kind: "quiz", title: ACADEMY.partner.badge, hint: `Сдать тест: ${ACADEMY.partner.block.toLowerCase()}`, earned: f.passed.has("partner") });
  for (const n of [3, 7, 30]) list.push({ key: `streak:${n}`, kind: "streak", title: `${n} ${n === 3 ? "дня" : "дней"} подряд`, hint: `Заниматься ${n} ${n === 3 ? "дня" : "дней"} без перерыва`, earned: f.bestStreak >= n });
  list.push({ key: "ai:first", kind: "ai", title: "Первый вопрос", hint: `Задать вопрос: ${ACADEMY.assistant}`, earned: f.asked });
  list.push({ key: "cert:main", kind: "cert", title: ACADEMY.main.expert, hint: "Получить сертификат основного курса", earned: f.certs.has("main") });
  if (partner) list.push({ key: "cert:partner", kind: "cert", title: ACADEMY.partner.expert, hint: "Получить сертификат партнёрского блока", earned: f.certs.has("partner") });
  return list;
}

/** Что нужно для сертификата: главы всех выбранных направлений (модуль 1 входит в каждое) и сданный тест. */
export function certReady(kind: "main" | "partner", tracks: TrackKey[], watched: Set<string>, passed: Set<string>) {
  const mine = tracksChapters(tracks);
  const need = kind === "partner" ? PARTNER_CHAPTERS : mine.length ? mine : FIRST_CHAPTERS;
  const left = need.filter((k) => !watched.has(k));
  return { need, left, quiz: passed.has(kind), ready: need.length > 0 && left.length === 0 && passed.has(kind) };
}
