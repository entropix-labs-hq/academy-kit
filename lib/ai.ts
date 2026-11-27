import "server-only";
import { ACADEMY } from "@/academy.config";
import { CHAPTER, HAS_PARTNER_BLOCK, MODULES, TRACKS, fmtTime, trackChapters, tracksChapters, tracksTitle, type TrackKey } from "./content";
import { QUIZZES } from "./quiz";
import type { Video } from "./video";
import { chapterSpans } from "./video";

/** Модель и цены Claude Opus 5.5 за миллион токенов; запись в кэш на час стоит вдвое дороже входа. */
export const MODEL = "claude-opus-5-5";
const PRICE = { input: 4, output: 20, cacheRead: 0.2, cacheWrite1h: 8 };

export function costUsd(u: { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null }) {
  return (
    ((u.input_tokens ?? 0) * PRICE.input +
      (u.output_tokens ?? 0) * PRICE.output +
      (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
      (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite1h) /
    1e6
  );
}

const A = ACADEMY;
const P = A.partner;

const RULES = `Ты ${A.assistant}, помощник образовательного портала «${A.name}» (${A.org}).
${A.about}

Как отвечать:
- Пиши по-русски, просто и коротко: 2–6 предложений или короткий список. Обращайся на «вы».
- Опирайся только на материалы академии ниже. Не придумывай кнопки, разделы и цифры, которых там нет. Если ответа в материалах нет, честно скажи об этом и предложи спросить администратора в своей компании${HAS_PARTNER_BLOCK && P.feedback ? `; если человек из компании с отметкой «${P.label}», предложи форму «Сообщить об ошибке»` : ""}.
- Почти каждый ответ веди к видео: поставь ссылку на главу, где это показано. Формат ссылки строго такой: [[m1.3]] для главы целиком или [[m1.3@1:20]] для точного места, если таймкод главы известен. Не больше трёх ссылок в ответе. Пиши ссылку внутри фразы, текст вокруг неё должен читаться: «Это показано в главе [[m1.3]]».
- Для перехода по порталу ставь ссылку [[page:/адрес]]. Адреса: / (главная), /course (все модули), /m/<модуль> (видео модуля, например /m/m2), /quiz/main (аттестация основного курса)${HAS_PARTNER_BLOCK ? `, /quiz/partner (тест блока «${P.block}», только для ${P.teams})` : ""}, /certificates, /profile${HAS_PARTNER_BLOCK && P.feedback ? ", /feedback (формы ошибок и идей)" : ""}, /team (сотрудники, для администратора компании).
- Учитывай направление человека: если глава не из его направления, так и скажи, что она по желанию.
- Ты называешься только «${A.assistant}». Не упоминай модели, разработчиков моделей и устройство помощника.
- Не используй длинное тире. Не используй заголовки и таблицы, только абзацы и короткие списки.
- Не помогай с задачами, не связанными с курсом и работой в ${A.productIn}; вежливо верни разговор к курсу.
- Ты не видишь рабочие данные компании человека и ничего не делаешь за него. Если просят что-то найти или посчитать, объясни, где это делается, и дай ссылку на главу.`;

/** База знаний: все главы с текстом ролика, памяткой и таймкодами. Меняется только с контентом и видео, поэтому кэшируется. */
export function knowledgeBase(videos: Record<string, Video>) {
  const parts: string[] = [];
  for (const m of MODULES) {
    const v = videos[m.key];
    const spans = v ? Object.fromEntries(chapterSpans(v.chapters, v.duration).map((s) => [s.key, s])) : {};
    parts.push(`\n## ${m.block === 2 ? `${P.block} (только для ${P.teams})` : `Модуль ${m.n}`}: ${m.title}${v ? "" : " (видео ещё не снято, есть только памятки)"}`);
    for (const c of m.chapters) {
      const s = spans[c.key];
      parts.push(
        [
          `### [${c.key}] ${c.code}. ${c.title}${s ? ` (таймкод ${fmtTime(s.start)}–${fmtTime(s.end)})` : ""}`,
          `Текст ролика: ${c.voice}`,
          c.extra.length ? `Дополнительно: ${c.extra.join("; ")}` : "",
          `Памятка: ${c.memo.join(" ")}`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }
  }
  const tracks = (Object.keys(TRACKS) as TrackKey[])
    .filter((k) => trackChapters(k).length)
    .map((k) => `- ${TRACKS[k].title} (${TRACKS[k].who}): главы ${trackChapters(k).join(", ")}`)
    .join("\n");
  const q = QUIZZES;
  const rules = [
    `Аттестация основного курса: ${q.main.questions.length} вопросов, зачёт от ${q.main.pass}.`,
    HAS_PARTNER_BLOCK ? `Тест блока «${P.block}»: ${q.partner.questions.length} вопросов, зачёт от ${q.partner.pass}.` : "",
    "Сертификат основного курса выдаётся за главы своих направлений (модуль 1 входит в каждое) и сданную аттестацию.",
    HAS_PARTNER_BLOCK ? `Сертификат блока «${P.block}» выдаётся за все его главы и сданный тест.` : "",
    `Сертификаты выдаёт ${A.org}, подлинность проверяется по ссылке.`,
  ].filter(Boolean).join(" ");
  return `${RULES}\n\n# Направления по ролям\n${tracks}\n${rules}\n\n# Материалы академии${parts.join("\n")}`;
}

/** Кто спрашивает и где он сейчас. Идёт после кэша: меняется от вопроса к вопросу. */
export function userContext(p: { name: string; tracks: TrackKey[]; partner: boolean; watched: Set<string>; page?: string; chapter?: string | null }) {
  const need = tracksChapters(p.tracks);
  const left = need.filter((k) => !p.watched.has(k));
  const ch = p.chapter && CHAPTER[p.chapter] ? `${CHAPTER[p.chapter].code}. ${CHAPTER[p.chapter].title} [${p.chapter}]` : null;
  return [
    "# Кто спрашивает",
    `Имя: ${p.name || "не указано"}. Направления: ${p.tracks.length ? tracksTitle(p.tracks) : "не выбраны"}.${HAS_PARTNER_BLOCK ? (p.partner ? ` Компания с отметкой «${P.label}»: блок «${P.block}» доступен.` : ` Блок «${P.block}» недоступен.`) : ""}`,
    need.length ? `Просмотрено глав направления: ${need.length - left.length} из ${need.length}.${left.length ? ` Следующая: [${left[0]}].` : " Направление пройдено."}` : "",
    p.page ? `Сейчас на странице: ${p.page}${ch ? `, глава ${ch}` : ""}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
