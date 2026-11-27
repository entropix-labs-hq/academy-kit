import "server-only";
import { CHAPTER, FIRST_CHAPTERS, HAS_PARTNER_BLOCK, PARTNER_CHAPTERS, tracksChapters } from "./content";
import type { Me, State } from "./data";
import { isPartner } from "./data";
import { chapterSpans } from "./video";

export type NextStep =
  | { kind: "chapter"; key: string; module: string; at: number; hasVideo: boolean; resume: boolean }
  | { kind: "quiz"; quiz: "main" | "partner" }
  | { kind: "cert"; cert: "main" | "partner" }
  | { kind: "done" };

/** Следующий шаг: первая непросмотренная глава направления, потом тест, потом сертификат, потом партнёрский блок. */
export function nextStep(me: Me, s: State): NextStep {
  const plan: { chapters: string[]; quiz: "main" | "partner" }[] = [];
  if (me.tracks.length) plan.push({ chapters: tracksChapters(me.tracks), quiz: "main" });
  if (HAS_PARTNER_BLOCK && isPartner(me)) plan.push({ chapters: PARTNER_CHAPTERS, quiz: "partner" });
  if (!plan.length) plan.push({ chapters: FIRST_CHAPTERS, quiz: "main" });

  // Без видео главу не «посмотреть»: такие пропускаем, пока есть снятые.
  for (const p of plan) {
    const left = p.chapters.filter((k) => !s.watched.has(k));
    const withVideo = left.filter((k) => s.videos[CHAPTER[k].module]);
    const key = withVideo[0] ?? null;
    if (key) return chapterStep(key, s);
    if (!left.length && !s.passed.has(p.quiz)) return { kind: "quiz", quiz: p.quiz };
    if (!left.length && !s.certs.some((c) => c.kind === p.quiz)) return { kind: "cert", cert: p.quiz };
    if (left.length) return chapterStep(left[0], s);
  }
  return { kind: "done" };
}

function chapterStep(key: string, s: State): NextStep {
  const mod = CHAPTER[key].module;
  const v = s.videos[mod];
  const span = v ? chapterSpans(v.chapters, v.duration).find((c) => c.key === key) : null;
  const pos = s.positions[mod]?.position ?? 0;
  const resume = !!span && pos > span.start + 3 && pos < span.end - 3;
  return { kind: "chapter", key, module: mod, at: resume ? pos : span?.start ?? 0, hasVideo: !!v, resume };
}
