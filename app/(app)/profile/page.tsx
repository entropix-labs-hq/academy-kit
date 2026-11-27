import { ACADEMY } from "@/academy.config";
import { IconLock, IconStar } from "@/components/icons";
import { Ring } from "@/components/ring";
import { BLOCK1_TRACKS, TRACKS } from "@/lib/content";
import { getState, requireMe } from "@/lib/data";
import { LEVELS } from "@/lib/xp";
import { signOut } from "../../auth/actions";
import { ProfileForm } from "./form";

export const metadata = { title: "Профиль" };

const KIND: Record<string, string> = { chapter: "Глава", module: "Модуль пройден", quiz: "Тест сдан", streak: "Серия дней", ai: `Первый вопрос: ${ACADEMY.assistant}`, cert: "Сертификат" };
const ROLE = { learner: "Ученик", company_admin: "Администратор компании", staff: "Команда академии" };

export default async function Profile() {
  const me = await requireMe();
  const s = await getState(me);
  return (
    <>
      <div className="page-head">
        <div className="row" style={{ gap: 20 }}>
          <Ring pct={s.level.pct} size={88} stroke={7} label={`Уровень ${s.level.n}`}>
            <div><b style={{ fontSize: 28, fontFamily: "var(--font-display)" }}>{s.level.n}</b></div>
          </Ring>
          <div>
            <span className="label">{ROLE[me.role]}{me.company ? ` · ${me.company.name}` : ""}</span>
            <h1 style={{ marginTop: 4 }}>{me.name || me.email}</h1>
            <p>{s.level.name} · {s.xp} опыта{s.level.next ? ` · до уровня «${s.level.next.name}» ${s.level.toNext}` : ""}</p>
          </div>
        </div>
        <form action={signOut}><button className="btn btn--secondary" type="submit">Выйти</button></form>
      </div>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card" id="track" aria-labelledby="p-h">
          <h2 id="p-h" style={{ marginBottom: 16 }}>Данные и направления</h2>
          <ProfileForm name={me.name} email={me.email} picked={me.tracks} goal={me.daily_goal} tracks={BLOCK1_TRACKS.map((k) => ({ key: k, title: TRACKS[k].title, who: TRACKS[k].who }))} />
        </section>
        <section className="card" aria-labelledby="lv-h">
          <h2 id="lv-h" style={{ marginBottom: 16 }}>Уровни</h2>
          <div className="stack">
            {LEVELS.map((l) => (
              <div key={l.n} className="between" style={{ opacity: s.xp >= l.from ? 1 : 0.55 }}>
                <span><b>{l.n}. {l.name}</b></span>
                <span className="muted small num">от {l.from} опыта</span>
              </div>
            ))}
          </div>
          <hr className="sep" />
          <p className="small muted">Опыт: глава 10, модуль целиком 50, сданный тест 100, неделя без перерыва 50, сертификат 100.</p>
          <p className="small muted" style={{ marginTop: 8 }}>Серия: {s.streak.current} подряд, лучшая {s.streak.best}.</p>
        </section>
      </div>

      <section className="section" id="badges" aria-labelledby="b-h">
        <h2 id="b-h">Бейджи · {s.badges.filter((b) => b.earned).length} из {s.badges.length}</h2>
        <div className="badges">
          {s.badges.map((b) => (
            <div key={b.key} className={`badge${b.earned ? " earned" : ""}`}>
              <span className="medal">{b.earned ? <IconStar size={24} /> : <IconLock size={20} />}</span>
              <b>{b.title}</b>
              <span>{b.earned ? "Получено" : b.hint}</span>
            </div>
          ))}
        </div>
      </section>

      {s.xpEvents.length ? (
        <section className="section" aria-labelledby="x-h">
          <h2 id="x-h">История опыта</h2>
          <div className="card table-wrap" style={{ padding: 0 }}>
            <table className="table">
              <tbody>
                {s.xpEvents.slice(0, 15).map((e) => (
                  <tr key={`${e.kind}:${e.ref}`}>
                    <td>{KIND[e.kind] ?? e.kind} {e.kind === "chapter" ? e.ref.replace(/^m(\d+)\./, "$1.").replace(/^b\./, "Б") : ""}</td>
                    <td className="num" style={{ textAlign: "right", color: "var(--accent-ink)", fontWeight: 600 }}>{e.xp ? `+${e.xp}` : "бейдж"}</td>
                    <td className="muted small num" style={{ textAlign: "right" }}>{new Date(e.created_at).toLocaleDateString("ru-RU", { timeZone: ACADEMY.timeZone })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
