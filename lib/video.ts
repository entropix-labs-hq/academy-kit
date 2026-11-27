// Видео модуля: таймкоды глав, субтитры VTT и ссылки на главы в ответах помощника.
// Без server-only: те же функции нужны плееру в браузере.

export type VideoChapter = { key: string; start: number };
export type Video = {
  module_key: string;
  provider: "youtube" | "file";
  src: string;
  chapters: VideoChapter[];
  duration: number;
  vtt: string;
  burned_subs: boolean;
};

const toSec = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);

/** chapters.txt инструмента записи: «0:46 2. Главный экран». Строки без номера (Начало, Что дальше) пропускаются. */
export function parseChapters(chapters: { key: string; n: number }[], text: string): VideoChapter[] {
  const out: VideoChapter[] = [];
  for (const line of text.split(/\r?\n/)) {
    const r = line.trim().match(/^(\d+(?::\d{2}){1,2})\s+(?:[БП])?(\d+)\.\s/);
    if (!r) continue;
    const n = Number(r[2]);
    const ch = chapters.find((c) => c.n === n);
    if (ch) out.push({ key: ch.key, start: toSec(r[1]) });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Границы глав: [start, end). Конец последней главы: начало экрана «Что дальше» или конец видео. */
export function chapterSpans(chapters: VideoChapter[], duration: number, outro?: number) {
  return chapters.map((c, i) => ({ ...c, end: chapters[i + 1]?.start ?? outro ?? duration }));
}

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** Короткая карта глав для браузера: без текстов голоса и памяток. */
export type ChapterMap = Record<string, { code: string; title: string; module: string }>;

export type Cue = { start: number; end: number; text: string };

export function parseVtt(vtt: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of vtt.replace(/\r/g, "").split(/\n\n+/)) {
    const lines = block.split("\n");
    const i = lines.findIndex((l) => l.includes("-->"));
    if (i < 0) continue;
    const [a, b] = lines[i].split("-->").map((s) => s.trim().split(" ")[0]);
    const sec = (t: string) => { const p = t.replace(",", ".").split(":").map(Number); return p.reduce((x, y) => x * 60 + y, 0); };
    const text = lines.slice(i + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (text) cues.push({ start: sec(a), end: sec(b), text });
  }
  return cues;
}

export type LinkPart = { kind: "chapter"; key: string; at: number | null } | { kind: "page"; path: string };

/** Ответ помощника ссылается так: [[m1.3]], [[m1.3@1:20]], [[page:/quiz/main]]. Всё остальное остаётся текстом. */
export function parseLinks(text: string): (string | LinkPart)[] {
  const out: (string | LinkPart)[] = [];
  const re = /\[\[(?:(m\d+\.\d+|b\.\d+)(?:@(\d+:\d{2}))?|page:(\/[\w\-/?=&.]*))\]\]/g;
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] ? { kind: "chapter", key: m[1], at: m[2] ? toSec(m[2]) : null } : { kind: "page", path: m[3] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Адрес главы: страница модуля с переходом на секунду. */
export function chapterHref(key: string, at?: number | null) {
  const mod = key.split(".")[0];
  return `/m/${mod}?ch=${key}${at != null ? `&t=${Math.round(at)}` : ""}`;
}

/** YouTube: из ссылки любого вида достаём id ролика. */
export function youtubeId(input: string) {
  const s = input.trim();
  const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s) ? s : null;
}
