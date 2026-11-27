import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AskButton } from "@/components/ask-button";
import { IconCheck } from "@/components/icons";
import { Player } from "@/components/player";
import { CHAPTER, MODULE, moduleLead, tracksChapters, tracksTitle } from "@/lib/content";
import { getState, isPartner, requireMe } from "@/lib/data";
import { chapterSpans, fmtTime } from "@/lib/video";

export async function generateMetadata({ params }: PageProps<"/m/[key]">) {
  const m = MODULE[(await params).key];
  return { title: m ? (m.block === 2 ? m.title : `Модуль ${m.n}. ${m.title}`) : "Модуль" };
}

export default async function ModulePage({ params, searchParams }: PageProps<"/m/[key]">) {
  const { key } = await params;
  const sp = await searchParams;
  const m = MODULE[key];
  if (!m) notFound();
  const me = await requireMe();
  if (m.block === 2 && !isPartner(me)) redirect("/course");
  const s = await getState(me);
  const v = s.videos[key];
  const inTrack = new Set(tracksChapters(me.tracks));
  const optional = m.block === 1 && !m.chapters.some((c) => inTrack.has(c.key));

  const spans = v ? chapterSpans(v.chapters, v.duration) : [];
  const chapters = m.chapters
    .map((c) => ({ c, span: spans.find((x) => x.key === c.key) }))
    .filter((x) => x.span)
    .map(({ c, span }) => ({ key: c.key, code: c.code, title: c.title, memo: c.memo, start: span!.start, end: span!.end }));

  const ch = typeof sp.ch === "string" && CHAPTER[sp.ch]?.module === key ? sp.ch : null;
  const t = typeof sp.t === "string" ? Number(sp.t) : NaN;
  const pos = s.positions[key]?.position ?? 0;
  const startAt = Number.isFinite(t) ? t : ch ? chapters.find((c) => c.key === ch)?.start ?? 0 : pos;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="label">
            <Link href="/course" className="link">Курс</Link> · {m.block === 2 ? `${ACADEMY.partner.block} · для ${ACADEMY.partner.teams}` : `Модуль ${m.n}`}
          </span>
          <h1 style={{ marginTop: 6 }}>{m.title}</h1>
          <p className="measure">{moduleLead(m)}</p>
        </div>
        <div className="row">
          {optional ? <span className="pill">По желанию: не из ваших направлений</span> : m.block === 1 ? <span className="pill pill--accent">В вашем направлении</span> : null}
        </div>
      </div>

      {v && chapters.length ? (
        <Player moduleKey={key} provider={v.provider} src={v.provider === "file" ? v.src : v.src} vtt={v.vtt} burnedSubs={v.burned_subs} chapters={chapters} watched={[...s.watched].filter((k) => CHAPTER[k]?.module === key)} startAt={startAt} />
      ) : (
        <div className="player-layout">
          <div>
            <div className="player">
              <div className="player-empty">
                <div>
                  <h2>Видео модуля готовится</h2>
                  <p>Скоро здесь будет ролик с главами. Пока прочитайте памятки ниже или спросите помощника.</p>
                </div>
              </div>
            </div>
            <div className="stack" style={{ marginTop: 24 }}>
              {m.chapters.map((c) => (
                <section key={c.key} className="card" id={c.key}>
                  <span className="label">Глава {c.code}{c.est ? ` · около ${Math.round(c.est / 60)} мин` : ""}</span>
                  <h2 style={{ margin: "4px 0 16px" }}>{c.title}</h2>
                  <ul className="memo">{c.memo.map((x) => <li key={x}>{x}</li>)}</ul>
                  {c.extra.length ? <ul className="memo" style={{ marginTop: 16 }}>{c.extra.filter((x) => !x.endsWith(":")).map((x) => <li key={x} className="small">{x}</li>)}</ul> : null}
                </section>
              ))}
            </div>
          </div>
          <aside className="card">
            <h3>Главы</h3>
            <ol className="stack" style={{ paddingLeft: 20, marginTop: 12 }}>
              {m.chapters.map((c) => (
                <li key={c.key}>
                  <a className="link" href={`#${c.key}`}>{c.title}</a> {s.watched.has(c.key) ? <IconCheck size={14} /> : null}
                </li>
              ))}
            </ol>
            <div style={{ marginTop: 20 }}><AskButton /></div>
          </aside>
        </div>
      )}

      {me.tracks.length > 0 && m.block === 1 && !optional && m.chapters.some((c) => !inTrack.has(c.key)) ? (
        <p className="muted small" style={{ marginTop: 16 }}>
          Для направлений «{tracksTitle(me.tracks)}» из этого модуля нужны главы: {m.chapters.filter((c) => inTrack.has(c.key)).map((c) => c.code).join(", ")}. Остальные по желанию.
        </p>
      ) : null}
      {v ? <p className="muted small" style={{ marginTop: 8 }}>Видео {fmtTime(v.duration)}. Глава засчитывается, когда просмотрено 80% её времени.</p> : null}
    </>
  );
}
