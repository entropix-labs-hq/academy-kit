"use client";
// Помощник: панель справа на любой странице. Ответ приходит потоком; ссылки на главы становятся кнопками,
// которые открывают видео на нужной секунде (на странице модуля перематывают плеер сразу).
import { ACADEMY } from "@/academy.config";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { chapterHref, fmtTime, parseLinks, type ChapterMap } from "@/lib/video";
import { IconClose, IconPlay, IconSend } from "./icons";
import { Orb } from "./orb";
import { toast } from "./toast";

type Msg = { role: "user" | "assistant"; text: string; error?: boolean };
type Ctx = { open: (o?: { question?: string; chapter?: string }) => void };
const AiCtx = createContext<Ctx>({ open: () => {} });
export const useAi = () => useContext(AiCtx);

const PAGES: Record<string, string> = {
  "/": "Главная",
  "/course": "Все модули",
  "/quiz/main": "Аттестация",
  "/quiz/partner": `Тест: ${ACADEMY.partner.block}`,
  "/certificates": "Сертификаты",
  "/profile": "Профиль",
  "/feedback": "Ошибки и идеи",
  "/team": "Команда",
};

const SUGGEST = ACADEMY.suggestions;

export function AiProvider({ children, name, chapters: CHAPTER }: { children: React.ReactNode; name: string; chapters: ChapterMap }) {
  const [shown, setShown] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [chapter, setChapter] = useState<string | null>(null);
  const path = usePathname();
  const router = useRouter();
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const ask = useCallback(
    async (q: string, ch: string | null) => {
      const question = q.trim();
      if (!question || busy) return;
      const history = msgs.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
      setMsgs((m) => [...m, { role: "user", text: question }, { role: "assistant", text: "" }]);
      setDraft("");
      setBusy(true);
      const patch = (fn: (t: Msg) => Msg) => setMsgs((m) => [...m.slice(0, -1), fn(m[m.length - 1])]);
      try {
        const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, history, page: path, chapter: ch }) });
        if (!res.ok || !res.body) {
          const e = await res.json().catch(() => ({ error: "Не получилось ответить." }));
          patch(() => ({ role: "assistant", text: e.error, error: true }));
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const l of lines) {
            if (!l.trim()) continue;
            const ev = JSON.parse(l);
            if (ev.t === "delta") patch((t) => ({ ...t, text: t.text + ev.text }));
            if (ev.t === "error") patch(() => ({ role: "assistant", text: ev.text, error: true }));
            if (ev.t === "done" && ev.badge) toast({ xp: ev.xp, text: "Бейдж «Первый вопрос»" });
          }
        }
      } catch {
        patch(() => ({ role: "assistant", text: "Нет связи. Попробуйте ещё раз.", error: true }));
      } finally {
        setBusy(false);
      }
    },
    [busy, msgs, path],
  );

  const ctx = useMemo<Ctx>(
    () => ({
      open: (o) => {
        setShown(true);
        setChapter(o?.chapter ?? null);
        if (o?.question) void ask(o.question, o.chapter ?? null);
      },
    }),
    [ask],
  );

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShown(false);
    window.addEventListener("keydown", onKey);
    setTimeout(() => input.current?.focus(), 50);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown]);
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [msgs]);

  const go = (key: string, at: number | null) => {
    const mod = key.split(".")[0];
    if (path === `/m/${mod}`) {
      window.dispatchEvent(new CustomEvent("academy:seek", { detail: { key, at } }));
      if (window.innerWidth < 900) setShown(false);
    } else {
      router.push(chapterHref(key, at));
      setShown(false);
    }
  };

  const render = (text: string) =>
    parseLinks(text).map((p, i) => {
      if (typeof p === "string")
        return (
          <span key={i}>
            {p.split(/\*\*(.+?)\*\*/g).map((t, j) => (j % 2 ? <b key={j}>{t}</b> : t))}
          </span>
        );
      if (p.kind === "page")
        return (
          <button key={i} type="button" className="ai-ref" onClick={() => { router.push(p.path); setShown(false); }}>
            {PAGES[p.path] ?? (p.path.startsWith("/m/") ? "Открыть модуль" : "Открыть")}
          </button>
        );
      const c = CHAPTER[p.key];
      if (!c) return null;
      return (
        <button key={i} type="button" className="ai-ref" onClick={() => go(p.key, p.at)}>
          <IconPlay size={14} />
          {c.code}. {c.title}
          {p.at != null ? ` · ${fmtTime(p.at)}` : ""}
        </button>
      );
    });

  const first = (name || "").split(" ")[0];
  return (
    <AiCtx.Provider value={ctx}>
      {children}
      {shown ? (
        <>
          <div className="ai-scrim" onClick={() => setShown(false)} />
          <aside className="ai-panel" role="dialog" aria-modal="true" aria-labelledby="ai-h">
            <div className="ai-head">
              <Orb size={36} />
              <div style={{ flex: 1 }}>
                <h2 id="ai-h">{ACADEMY.assistant}</h2>
                <span className="label">Отвечает по видео академии и ведёт к нужной минуте</span>
              </div>
              <button type="button" className="icon-btn" onClick={() => setShown(false)} aria-label="Закрыть">
                <IconClose />
              </button>
            </div>
            <div className="ai-body" ref={body} aria-live="polite">
              {msgs.length === 0 ? (
                <>
                  <div className="ai-hero">
                    <Orb size={96} dense />
                    <h3>{first ? `${first}, чем помочь?` : "Чем помочь?"}</h3>
                    <p className="muted small measure">Спросите о работе в {ACADEMY.productIn} или об обучении. Я покажу главу, где это объясняется.</p>
                  </div>
                  <div className="ai-sugg">
                    {(chapter && CHAPTER[chapter] ? [`Объясни коротко главу «${CHAPTER[chapter].title}»`, ...SUGGEST.slice(0, 3)] : SUGGEST).map((s) => (
                      <button key={s} type="button" onClick={() => void ask(s, chapter)}>{s}</button>
                    ))}
                  </div>
                </>
              ) : (
                msgs.map((m, i) =>
                  m.role === "user" ? (
                    <div key={i} className="ai-msg user">{m.text}</div>
                  ) : m.text ? (
                    <div key={i} className={`ai-msg bot${m.error ? " muted" : ""}`}>{render(m.text)}</div>
                  ) : (
                    <div key={i} className="ai-thinking"><Orb size={28} /> Ищу в видео академии…</div>
                  ),
                )
              )}
            </div>
            <form
              className="ai-form"
              onSubmit={(e) => {
                e.preventDefault();
                void ask(draft, chapter);
              }}
            >
              <label htmlFor="ai-q" className="sr-only">Вопрос помощнику</label>
              <textarea
                id="ai-q"
                ref={input}
                className="input"
                rows={1}
                value={draft}
                placeholder={`Ваш вопрос о работе в ${ACADEMY.productIn}`}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void ask(draft, chapter);
                  }
                }}
              />
              <button className="btn btn--primary" type="submit" disabled={busy || !draft.trim()} aria-label="Отправить вопрос">
                <IconSend />
              </button>
            </form>
          </aside>
        </>
      ) : null}
    </AiCtx.Provider>
  );
}
