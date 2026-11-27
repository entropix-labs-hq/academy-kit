// Привязать видео модуля: ссылка YouTube, главы из chapters.txt и, если есть, субтитры .vtt из той же папки.
//   npm run video -- m2 https://youtu.be/XXXXXXXXXXX ./video/m2
//   добавьте --burned, если субтитры уже вшиты в ролик (тогда VTT идёт только в текст и в базу знаний помощника)
// chapters.txt: строки вида «0:46 2. Название главы» (номер главы внутри модуля; в партнёрском блоке можно «П2.»).
// Последняя строка может быть «7:38 Что дальше»: конец последней главы. То же делает форма «Управление» → «Видео модулей».
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { admin, root } from "./_env.mjs";

const [moduleKey, link, dir] = process.argv.slice(2);
if (!moduleKey || !link || !dir) throw new Error("Нужно: модуль (m1, m2… или b), ссылка YouTube, папка с chapters.txt");
const sb = await admin();
const id = link.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? (/^[\w-]{11}$/.test(link) ? link : null);
if (!id) throw new Error("Не похоже на ссылку YouTube");
const content = JSON.parse(readFileSync(join(root, "content", "academy.json"), "utf8"));
const mod = content.modules.find((m) => m.key === moduleKey);
if (!mod) throw new Error(`Нет модуля ${moduleKey}. Есть: ${content.modules.map((m) => m.key).join(", ")}`);
const file = join(dir, "chapters.txt");
if (!existsSync(file)) throw new Error(`Нет файла ${file}`);

const toSec = (t) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
const chapters = [];
let outro = null;
for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
  const r = line.trim().match(/^(\d+(?::\d{2}){1,2})\s+(?:[БП])?(\d+)\.\s/);
  const ch = r && mod.chapters.find((c) => c.n === Number(r[2]));
  if (ch) chapters.push({ key: ch.key, start: toSec(r[1]) });
  const o = line.trim().match(/^(\d+(?::\d{2}){1,2})\s+Что дальше/);
  if (o) outro = toSec(o[1]);
}
if (!chapters.length) throw new Error("В chapters.txt не нашлось глав");
const vttFile = readdirSync(dir).find((f) => f.endsWith(".vtt"));
const vtt = vttFile ? readFileSync(join(dir, vttFile), "utf8") : "";
const { error } = await sb.from("videos").upsert({
  module_key: moduleKey,
  provider: "youtube",
  src: id,
  chapters,
  duration: outro ?? chapters.at(-1).start + 120,
  ...(vtt ? { vtt } : {}),
  burned_subs: process.argv.includes("--burned"),
  updated_at: new Date().toISOString(),
});
if (error) throw error;
console.log(`${moduleKey}: YouTube ${id}, глав ${chapters.length} из ${mod.chapters.length}, субтитры ${vtt ? "есть" : "нет"}`);
