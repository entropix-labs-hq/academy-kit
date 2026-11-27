"use client";
// Плеер модуля: YouTube (по ссылке) или файл. Главы на шкале и списком, памятка текущей главы под видео.
// Глава считается просмотренной, когда увидено 80% её секунд. Пульс уходит на сервер раз в 15 секунд.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtTime, parseVtt, type Cue } from "@/lib/video";
import { useAi } from "./ai-panel";
import { IconCheck, IconPlay, IconSpark } from "./icons";
import { toast } from "./toast";

export type PlayerChapter = { key: string; code: string; title: string; memo: string[]; start: number; end: number };
type Props = {
  moduleKey: string;
  provider: "youtube" | "file";
  src: string;
  vtt: string;
  burnedSubs: boolean;
  chapters: PlayerChapter[];
  watched: string[];
  startAt: number;
};

type YTPlayer = { getCurrentTime(): number; getDuration(): number; getPlayerState(): number; seekTo(s: number, allow: boolean): void; playVideo(): void; destroy(): void };
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, o: object) => YTPlayer; PlayerState: { PLAYING: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYT(): Promise<NonNullable<Window["YT"]>> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
}

export function Player(p: Props) {
  const ai = useAi();
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const [time, setTime] = useState(p.startAt);
  const [duration, setDuration] = useState(p.chapters.at(-1)?.end ?? 0);
  const [done, setDone] = useState(() => new Set(p.watched));
  const seen = useRef(new Set<number>());
  const pending = useRef({ seconds: 0, chapters: new Set<string>(), last: 0 });
  const cues = useMemo<Cue[]>(() => (p.vtt ? parseVtt(p.vtt) : []), [p.vtt]);

  const now = () => (p.provider === "youtube" ? yt.current?.getCurrentTime() ?? 0 : video.current?.currentTime ?? 0);
  const playing = () => (p.provider === "youtube" ? yt.current?.getPlayerState() === 1 : !!video.current && !video.current.paused && !video.current.ended);

  const seek = useCallback(
    (t: number, play = true) => {
      if (p.provider === "youtube") {
        yt.current?.seekTo(t, true);
        if (play) yt.current?.playVideo();
      } else if (video.current) {
        video.current.currentTime = t;
        if (play) void video.current.play().catch(() => {});
      }
      setTime(t);
    },
    [p.provider],
  );

  const flush = useCallback(async () => {
    const pend = pending.current;
    const body = { module: p.moduleKey, position: now(), seconds: pend.seconds, chapters: [...pend.chapters] };
    if (!body.seconds && !body.chapters.length) return;
    pend.seconds = 0;
    pend.chapters.clear();
    try {
      const res = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });
      const gain = (await res.json()) as { xp: number; badges: string[] };
      if (gain.badges?.some((b) => b.startsWith("module:"))) toast({ xp: gain.xp, text: "Модуль пройден, новый бейдж" });
      else if (gain.badges?.some((b) => b.startsWith("streak:"))) toast({ xp: gain.xp || undefined, text: "Серия дней растёт" });
      else if (gain.xp) toast({ xp: gain.xp, text: "Глава просмотрена" });
    } catch {
      // Нет связи: секунды потеряются, главы досчитаются при следующем просмотре.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.moduleKey]);

  // Создание плеера.
  useEffect(() => {
    let cancelled = false;
    const box = host.current;
    let inst: YTPlayer | null = null;
    if (p.provider === "youtube" && box) {
      const el = document.createElement("div");
      el.className = "yt";
      box.appendChild(el);
      void loadYT().then((YT) => {
        if (cancelled) return;
        // Методы плеера появляются только после onReady: до него yt.current пуст и такт его не трогает.
        inst = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          videoId: p.src,
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1, cc_load_policy: 0, iv_load_policy: 3, start: Math.floor(p.startAt), hl: "ru" },
          events: {
            onReady: (e: { target: YTPlayer }) => {
              if (cancelled) return;
              yt.current = e.target;
              const d = e.target.getDuration();
              if (d) setDuration(d);
            },
          },
        });
      });
    }
    return () => {
      cancelled = true;
      inst?.destroy();
      yt.current = null;
      box?.querySelectorAll(".yt, iframe").forEach((n) => n.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.provider, p.src]);

  // Такт: время, увиденные секунды, досмотренные главы, пульс.
  useEffect(() => {
    const iv = setInterval(() => {
      const t = now();
      setTime(t);
      if (!playing()) return;
      seen.current.add(Math.floor(t));
      const pend = pending.current;
      const dt = pend.last ? Math.min(2, (Date.now() - pend.last) / 1000) : 0.5;
      pend.last = Date.now();
      pend.seconds += dt;
      for (const c of p.chapters) {
        if (done.has(c.key)) continue;
        let n = 0;
        for (let s = Math.floor(c.start); s < Math.floor(c.end); s++) if (seen.current.has(s)) n++;
        if (n >= (c.end - c.start) * 0.8) {
          pend.chapters.add(c.key);
          setDone((d) => new Set(d).add(c.key));
          void flush();
        }
      }
      if (pend.seconds >= 15) void flush();
    }, 500);
    const leave = () => void flush();
    window.addEventListener("pagehide", leave);
    return () => { clearInterval(iv); window.removeEventListener("pagehide", leave); void flush(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, flush]);

  // Переход из ответа помощника на этой же странице.
  useEffect(() => {
    const on = (e: Event) => {
      const { key, at } = (e as CustomEvent<{ key: string; at: number | null }>).detail;
      const c = p.chapters.find((x) => x.key === key);
      if (c) seek(at ?? c.start);
    };
    window.addEventListener("academy:seek", on);
    return () => window.removeEventListener("academy:seek", on);
  }, [p.chapters, seek]);

  const cur = p.chapters.find((c) => time >= c.start && time < c.end) ?? (time < (p.chapters[0]?.start ?? 0) ? p.chapters[0] : p.chapters.at(-1));
  const cue = !p.burnedSubs ? cues.find((c) => time >= c.start && time < c.end) : null;
  const total = Math.max(duration, 1);

  return (
    <div className="player-layout">
      <div>
        <div className="player" ref={host}>
          {p.provider === "file" ? (
            <video
              ref={video}
              src={p.src.includes("#") ? p.src : `${p.src}#t=0.5`}
              controls
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration);
                if (p.startAt) e.currentTarget.currentTime = p.startAt;
              }}
            />
          ) : null}
          {cue ? <div className="caption">{cue.text}</div> : null}
        </div>
        <div
          className="timeline"
          role="slider"
          tabIndex={0}
          aria-label="Главы видео"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={cur ? `${cur.code}. ${cur.title}, ${fmtTime(time)}` : fmtTime(time)}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            seek(((e.clientX - r.left) / r.width) * total);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") seek(Math.min(total, time + 10), false);
            if (e.key === "ArrowLeft") seek(Math.max(0, time - 10), false);
          }}
        >
          {p.chapters.map((c) => (
            <span key={c.key} className={`seg${done.has(c.key) ? " done" : ""}${cur?.key === c.key ? " cur" : ""}`} style={{ left: `${(c.start / total) * 100}%`, width: `${((c.end - c.start) / total) * 100}%` }} title={`${c.code}. ${c.title}`} />
          ))}
          <span className="head" style={{ left: `${(time / total) * 100}%` }} />
        </div>

        {cur ? (
          <section className="card" style={{ marginTop: 24 }} aria-labelledby="memo-h">
            <div className="between" style={{ marginBottom: 16, alignItems: "start" }}>
              <div>
                <span className="label">Памятка главы {cur.code}</span>
                <h2 id="memo-h" style={{ marginTop: 4 }}>{cur.title}</h2>
              </div>
              {done.has(cur.key) ? <span className="pill pill--ok"><IconCheck size={16} /> Просмотрено</span> : null}
            </div>
            <ul className="memo">
              {cur.memo.map((m) => <li key={m}>{m}</li>)}
            </ul>
            <div className="row" style={{ marginTop: 24 }}>
              <button type="button" className="btn btn--secondary" onClick={() => ai.open({ chapter: cur.key })}>
                <IconSpark size={18} /> Спросить помощника про эту главу
              </button>
            </div>
          </section>
        ) : null}

        {cues.length ? (
          <details className="card more" style={{ marginTop: 16 }}>
            <summary>Текст видео</summary>
            <div className="transcript" style={{ marginTop: 12 }}>
              {cues.map((c, i) => (
                <button key={i} type="button" className={time >= c.start && time < c.end ? "cur" : ""} onClick={() => seek(c.start)}>
                  <span className="muted num">{fmtTime(c.start)}</span>
                  <span>{c.text}</span>
                </button>
              ))}
            </div>
          </details>
        ) : null}
      </div>

      <aside className="card" style={{ padding: 0 }} aria-label="Главы">
        <div className="between" style={{ padding: "16px 20px 8px" }}>
          <h3>Главы</h3>
          <span className="muted small num">{p.chapters.filter((c) => done.has(c.key)).length} из {p.chapters.length}</span>
        </div>
        <div className="chapters">
          {p.chapters.map((c) => (
            <button key={c.key} type="button" aria-current={cur?.key === c.key ? "true" : undefined} onClick={() => seek(c.start)}>
              <span className={`ck${done.has(c.key) ? " done" : ""}`}>{done.has(c.key) ? <IconCheck size={14} /> : cur?.key === c.key ? <IconPlay size={12} /> : c.code.split(".").at(-1)}</span>
              <span className="t">{c.title}</span>
              <span className="tc">{fmtTime(c.start)}</span>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
