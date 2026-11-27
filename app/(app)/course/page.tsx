import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { IconCheck, IconClock } from "@/components/icons";
import { Bar } from "@/components/ring";
import { MODULES, moduleLead, tracksChapters } from "@/lib/content";
import { getState, isPartner, requireMe } from "@/lib/data";
import { fmtTime } from "@/lib/video";

export const metadata = { title: "Курс" };

export default async function Course() {
  const me = await requireMe();
  const s = await getState(me);
  const mine = new Set(tracksChapters(me.tracks));
  const b1 = MODULES.filter((m) => m.block === 1);
  const track = b1.filter((m) => m.chapters.some((c) => mine.has(c.key)));
  const rest = b1.filter((m) => !track.includes(m));
  const card = (m: (typeof MODULES)[number]) => {
    const v = s.videos[m.key];
    const d = m.chapters.filter((c) => s.watched.has(c.key)).length;
    const needed = m.chapters.filter((c) => mine.has(c.key)).length;
    return (
      <Link key={m.key} href={`/m/${m.key}`} className="card" style={{ display: "grid", gap: 12, alignContent: "start" }}>
        <div className="between">
          <span className="label">{m.block === 2 ? ACADEMY.partner.block : `Модуль ${m.n}`}</span>
          {d === m.chapters.length ? <span className="pill pill--ok"><IconCheck size={14} /> Пройден</span> : v ? <span className="pill"><IconClock size={14} /> {fmtTime(v.duration)}</span> : <span className="pill">Видео готовится</span>}
        </div>
        <h3>{m.title}</h3>
        <p className="muted small">{moduleLead(m)}</p>
        <div>
          <Bar pct={(d / m.chapters.length) * 100} label={`${m.title}: ${d} из ${m.chapters.length}`} />
          <p className="label" style={{ marginTop: 8 }}>
            {d} из {m.chapters.length} глав{needed && needed < m.chapters.length ? ` · для направления нужны ${needed}` : ""}
          </p>
        </div>
      </Link>
    );
  };
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Курс</h1>
          <p className="measure">Каждый модуль это одно видео с главами и памятками. Сначала ваши направления, остальное по желанию: за него тоже даются опыт и бейджи.</p>
        </div>
      </div>
      {track.length ? (
        <section>
          <h2 style={{ marginBottom: 16 }}>Ваши направления</h2>
          <div className="grid grid-3">{track.map(card)}</div>
        </section>
      ) : null}
      {isPartner(me) ? (
        <section className="section">
          <h2 style={{ marginBottom: 16 }}>{ACADEMY.partner.block}. Для {ACADEMY.partner.teams}</h2>
          <div className="grid grid-3">{MODULES.filter((m) => m.block === 2).map(card)}</div>
        </section>
      ) : null}
      <section className="section">
        <h2 style={{ marginBottom: 16 }}>Остальные модули</h2>
        <div className="grid grid-3">{rest.map(card)}</div>
      </section>
    </>
  );
}
