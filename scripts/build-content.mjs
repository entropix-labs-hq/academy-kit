// Собирает content/academy.json из content/course.md. Формат описан в content/README.md.
//   npm run content                 — из content/course.md
//   npm run content -- путь/к/файлу.md
// Файл курса — источник правды по текстам: модули, главы, текст ролика, памятки.
// Направления лежат в content/tracks.ts, тесты в content/quiz.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const src = process.argv[2] || join(root, "content", "course.md");
const lines = readFileSync(src, "utf8").split(/\r?\n/).map((l) => l.trim());

const modules = [];
let mod = null;
let ch = null;
let part = null; // summary | screen | voice | extra | memo | skip

const minutes = (s) => {
  const m = s?.match(/([\d,.]+)\s*мин/);
  return m ? Math.round(parseFloat(m[1].replace(",", ".")) * 60) : null;
};

function closeChapter() {
  if (ch && mod) mod.chapters.push(ch);
  ch = null;
}

for (const line of lines) {
  if (!line) continue;
  let m;
  if ((m = line.match(/^## Модуль (\d+)\.\s+(.+)$/))) {
    closeChapter();
    mod = { key: `m${m[1]}`, block: 1, n: Number(m[1]), title: m[2].trim(), summary: "", chapters: [] };
    modules.push(mod);
    part = "summary";
    continue;
  }
  if ((m = line.match(/^## Партнёрский блок\.\s+(.+)$/))) {
    closeChapter();
    mod = { key: "b", block: 2, n: 0, title: m[1].trim(), summary: "", chapters: [] };
    modules.push(mod);
    part = "summary";
    continue;
  }
  if ((m = line.match(/^### (?:(\d+)\.(\d+)|П(\d+))\.\s+(.+?)(?:\s+·\s+(.+))?$/))) {
    closeChapter();
    if (!mod) continue;
    const isPartner = m[3] !== undefined;
    if (isPartner !== (mod.block === 2)) throw new Error(`Глава «${line}» не подходит модулю ${mod.key}: в партнёрском блоке главы П1, П2…, в модуле N главы N.1, N.2…`);
    if (!isPartner && Number(m[1]) !== mod.n) throw new Error(`Глава «${line}» лежит в модуле ${mod.n}: номер должен начинаться с ${mod.n}.`);
    const n = Number(isPartner ? m[3] : m[2]);
    ch = { key: isPartner ? `b.${n}` : `${mod.key}.${n}`, code: isPartner ? `П${n}` : `${m[1]}.${m[2]}`, n, title: m[4].trim(), est: minutes(m[5]), screen: [], voice: [], extra: [], memo: [] };
    part = null;
    continue;
  }
  if (line.startsWith("#")) { closeChapter(); if (/^# /.test(line)) mod = null; part = "skip"; continue; }
  if (part === "skip") continue;
  if (!ch) {
    if (mod && part === "summary" && !mod.summary) mod.summary = line;
    continue;
  }
  if (line.startsWith("Экран.")) { part = "screen"; ch.screen.push(line.slice(6).trim()); continue; }
  if (line.startsWith("Голос.")) { part = "voice"; ch.voice.push(line.slice(6).trim()); continue; }
  if (line === "Памятка.") { part = "memo"; continue; }
  const text = line.replace(/^[-*•]\s+/, "");
  if (part === "memo") ch.memo.push(text);
  else if (part === "voice" || part === "extra") { ch.extra.push(text); part = "extra"; }
  else if (part === "screen") ch.screen.push(text);
}
closeChapter();

for (const mo of modules) for (const c of mo.chapters) { c.screen = c.screen.join(" "); c.voice = c.voice.join(" "); }

if (!modules.length) throw new Error("Не нашёл ни одного модуля: заголовки модулей пишутся как «## Модуль 1. Название».");
if (!modules.some((m) => m.key === "m1")) throw new Error("Нужен модуль 1: его смотрят все, с него начинается курс.");
const keys = modules.map((m) => m.key);
const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
if (dup.length) throw new Error(`Модули повторяются: ${dup.join(", ")}`);
const bad = modules.filter((m) => !m.chapters.length).map((m) => m.key);
if (bad.length) throw new Error(`Модули без глав: ${bad.join(", ")}`);
for (const m of modules) for (const c of m.chapters) if (!c.memo.length || !c.voice) throw new Error(`Глава ${c.code} без памятки или текста «Голос.»`);

const out = { source: src.replace(root, "").replace(/\\/g, "/").replace(/^\//, ""), modules };
writeFileSync(join(root, "content", "academy.json"), JSON.stringify(out, null, 1) + "\n");
console.log(modules.map((m) => `${m.key}: ${m.title}, глав ${m.chapters.length}`).join("\n"));
