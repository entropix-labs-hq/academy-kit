import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { IconArrow, IconAward, IconCheck, IconFlame, IconLock, IconPlay, IconSpark, IconStar } from "@/components/icons";
import { Bar, Ring } from "@/components/ring";
import { AskButton } from "@/components/ask-button";
import { CHAPTER, MODULE, minutesWord, trackModules, tracksChapters, tracksTitle } from "@/lib/content";
import { getState, isPartner, requireMe } from "@/lib/data";
import { nextStep } from "@/lib/next-step";
import { chapterHref, chapterSpans, fmtTime } from "@/lib/video";
import { QUIZZES } from "@/lib/quiz";
import { localDay } from "@/lib/xp";

const quizInfo = { main: { count: QUIZZES.main.questions.length, pass: QUIZZES.main.pass }, partner: { count: QUIZZES.partner.questions.length, pass: QUIZZES.partner.pass } };

export const metadata = { title: "Главная" };

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

export default async function Home() {
  const me = await requireMe();
  const s = await getState(me);
  const pTotal = s.certPartner?.need.length ?? 0;
  const pDone = pTotal - (s.certPartner?.left.length ?? pTotal);
  const step = nextStep(me, s);
  const track = me.tracks.length ? { title: tracksTitle(me.tracks) } : null;
  const need = tracksChapters(me.tracks);
  const doneN = need.filter((k) => s.watched.has(k)).length;
  const pct = need.length ? Math.round((doneN / need.length) * 100) : 0;
  const goalMin = me.daily_goal;
  const todayMin = Math.floor(s.todaySeconds / 60);
  const days = new Set(s.days);
  const today = localDay();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.parse(today + "T00:00:00Z") - (6 - i) * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    return { iso, wd: WD[d.getUTCDay()], on: days.has(iso), today: iso === today };
  });
  const earned = s.badges.filter((b) => b.earned);
  // Ближайшие цели: модули своих направлений, первый вопрос, серия, тест, сертификат. Чужие модули в конце.
  const myModules = new Set(trackModules(me.tracks).map((m) => `module:${m}`));
  const rank = (k: string) => (myModules.has(k) ? 0 : k === "ai:first" ? 1 : k === "streak:3" ? 2 : k === "quiz:main" ? 3 : k === "cert:main" ? 4 : k === "module:b" ? 5 : 9);
  const nextBadges = s.badges.filter((b) => !b.earned).sort((a, b) => rank(a.key) - rank(b.key)).slice(0, Math.max(2, 6 - earned.length));
  const first = me.name.split(" ")[0];

  return (
    <>
      <NextCard step={step} s={s} first={first} />

      <div className="stats card" style={{ marginTop: 16 }}>
        <div className="stat">
          <Ring pct={Math.min(100, (todayMin / goalMin) * 100)} size={64} label={`Цель на день: ${todayMin} из ${goalMin} минут`}>
            <IconClockSmall done={todayMin >= goalMin} />
          </Ring>
          <div>
            <b className="num">{todayMin} из {goalMin}</b>
            <span className="label">{todayMin >= goalMin ? "Цель дня выполнена" : `${minutesWord(goalMin)} сегодня, цель дня`}</span>
          </div>
        </div>
        <div className="stat">
          <div style={{ width: 64, height: 64, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--surface-2)", color: s.streak.today ? "var(--flame)" : "var(--muted)" }}>
            <IconFlame size={30} />
          </div>
          <div>
            <b className="num">{s.streak.current} {s.streak.current % 10 === 1 && s.streak.current % 100 !== 11 ? "день" : [2, 3, 4].includes(s.streak.current % 10) && ![12, 13, 14].includes(s.streak.current % 100) ? "дня" : "дней"} подряд</b>
            <div className="week" aria-label="Занятия за неделю">
              {week.map((d) => (
                <i key={d.iso} className={`${d.on ? "on" : ""}${d.today ? " today" : ""}`} title={d.iso}>{d.wd}</i>
              ))}
            </div>
          </div>
        </div>
        <div className="stat">
          <Ring pct={s.level.pct} size={64} label={`Уровень ${s.level.n}`}>
            <b style={{ fontSize: 22 }}>{s.level.n}</b>
          </Ring>
          <div>
            <b className="num">{s.xp} опыта</b>
            <span className="label">{s.level.name}{s.level.next ? `. До уровня ${s.level.next.n}: ${s.level.toNext}` : ". Высший уровень"}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-2 section" style={{ alignItems: "start" }}>
        <section aria-labelledby="track-h">
          <div className="between" style={{ marginBottom: 16 }}>
            <div>
              <h2 id="track-h">Ваши направления{track ? `: ${track.title}` : ""}</h2>
              {track ? <p className="muted small" style={{ marginTop: 4 }}>{doneN} из {need.length} глав · {pct}%</p> : null}
            </div>
            <Link className="link small" href="/profile#track">Изменить направления</Link>
          </div>
          {track ? (
            <div className="mod-list">
              {trackModules(me.tracks).map((mk) => {
                const m = MODULE[mk];
                const keys = need.filter((k) => CHAPTER[k].module === mk);
                const d = keys.filter((k) => s.watched.has(k)).length;
                const full = keys.length === m.chapters.length;
                return (
                  <Link key={mk} href={`/m/${mk}`} className="card mod-row">
                    <span className={`mod-no${d === keys.length ? " done" : ""}`}>{d === keys.length ? <IconCheck /> : m.block === 2 ? "Б" : m.n}</span>
                    <div>
                      <h3>{m.title}</h3>
                      <span className="muted small">
                        {full ? `${m.chapters.length} глав` : keys.map((k) => `${CHAPTER[k].code} ${CHAPTER[k].title}`).join(", ")}
                        {s.videos[mk] ? "" : " · видео готовится"}
                      </span>
                      <Bar pct={(d / keys.length) * 100} label={`${m.title}: ${d} из ${keys.length}`} />
                    </div>
                    <span className="muted small num">{d}/{keys.length}</span>
                  </Link>
                );
              })}
              <CertRow kind="main" s={s} />
            </div>
          ) : (
            <div className="card"><p>Направления не выбраны. <Link className="link" href="/welcome">Выбрать</Link></p></div>
          )}
          {isPartner(me) ? (
            <div style={{ marginTop: 32 }}>
              <h2 style={{ marginBottom: 16 }}>{ACADEMY.partner.block}</h2>
              <div className="mod-list">
                <Link href="/m/b" className="card mod-row">
                  <span className={`mod-no${s.certPartner?.left.length === 0 ? " done" : ""}`}>П</span>
                  <div>
                    <h3>{MODULE.b?.title}</h3>
                    <span className="muted small">{pTotal} {pTotal === 1 ? "глава" : pTotal < 5 ? "главы" : "глав"} · для {ACADEMY.partner.teams}{s.videos.b ? "" : " · видео готовится"}</span>
                    <Bar pct={pTotal ? (pDone / pTotal) * 100 : 0} label={ACADEMY.partner.block} />
                  </div>
                  <span className="muted small num">{pDone}/{pTotal}</span>
                </Link>
                <CertRow kind="partner" s={s} />
              </div>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="badges-h">
          <div className="between" style={{ marginBottom: 16 }}>
            <h2 id="badges-h">Достижения</h2>
            <Link className="link small" href="/profile#badges">Все {s.badges.length}</Link>
          </div>
          <div className="badges">
            {[...earned.slice(0, 6), ...nextBadges].slice(0, 6).map((b) => (
              <div key={b.key} className={`badge${b.earned ? " earned" : ""}`}>
                <span className="medal">{b.earned ? <IconStar size={24} /> : <IconLock size={20} />}</span>
                <b>{b.title}</b>
                <span>{b.earned ? "Получено" : b.hint}</span>
              </div>
            ))}
          </div>
          <div className="card card--flat" style={{ marginTop: 16, display: "flex", gap: 16, alignItems: "center" }}>
            <IconSpark size={28} className="flame" />
            <div style={{ flex: 1 }}>
              <b>Не нашли ответ в видео?</b>
              <p className="muted small">{ACADEMY.assistant} отвечает по материалам академии и открывает нужную главу.</p>
            </div>
            <AskButton />
          </div>
        </section>
      </div>
    </>
  );
}

function IconClockSmall({ done }: { done: boolean }) {
  return done ? <IconCheck size={26} /> : <IconPlay size={22} />;
}

function NextCard({ step, s, first }: { step: ReturnType<typeof nextStep>; s: Awaited<ReturnType<typeof getState>>; first: string }) {
  const hi = first ? `${first}, ` : "";
  if (step.kind === "chapter") {
    const c = CHAPTER[step.key];
    const m = MODULE[step.module];
    const v = s.videos[step.module];
    const span = v ? chapterSpans(v.chapters, v.duration).find((x) => x.key === step.key) : null;
    const yt = v?.provider === "youtube" ? `https://i.ytimg.com/vi/${v.src}/maxresdefault.jpg` : null;
    const href = chapterHref(step.key, step.resume ? step.at : null);
    const watchedPct = span && step.resume ? ((step.at - span.start) / (span.end - span.start)) * 100 : 0;
    return (
      <section className="hero-card" data-enter aria-labelledby="next-h">
        <div>
          <span className="label">{step.resume ? `${hi}продолжим с места остановки` : `${hi}следующий шаг`}</span>
          <h1 id="next-h">{c.title}</h1>
          <p>{m.block === 2 ? ACADEMY.partner.block : `Модуль ${m.n}. ${m.title}`} · глава {c.code}{span ? ` · ${fmtTime(span.end - span.start)}` : ""}. {c.memo[0]}</p>
          <div className="hero-actions">
            <Link className="btn btn--primary" href={href}>
              <IconPlay size={18} /> {step.resume ? "Продолжить" : step.hasVideo ? "Смотреть" : "Открыть памятку"}
            </Link>
            <Link className="btn btn--secondary" href="/course">Все модули</Link>
          </div>
        </div>
        <Link href={href} className="thumb" aria-label={`Смотреть: ${c.title}`}>
          {yt ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={yt} alt="" />
          ) : v?.provider === "file" ? (
            // Ролик файлом: превью это кадр с начала главы.
            <video src={`${v.src}#t=${Math.max(0.1, step.resume ? step.at : span?.start ?? 0)}`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} />
          ) : (
            <div className="thumb-empty" style={{ height: "100%" }}>
              {v ? <span><b style={{ color: "var(--hero-accent-ink)", fontSize: 28, fontFamily: "var(--font-display)" }}>{c.code}</b><br />{c.title}</span> : <span>Видео модуля готовится. Памятка уже доступна.</span>}
            </div>
          )}
          {v ? <span className="play"><span><IconPlay size={28} /></span></span> : null}
          {span ? <span className="tc">{fmtTime(step.resume ? step.at : span.start)}</span> : null}
          {watchedPct > 0 ? <span className="thumb-bar"><i style={{ width: `${watchedPct}%` }} /></span> : null}
        </Link>
      </section>
    );
  }
  const text =
    step.kind === "quiz"
      ? { label: "Видео направлений просмотрены", h: step.quiz === "main" ? "Пора на аттестацию" : `Пора на тест: ${ACADEMY.partner.block.toLowerCase()}`, p: `${quizInfo[step.quiz].count} вопросов, зачёт от ${quizInfo[step.quiz].pass} верных. После зачёта откроется сертификат.`, href: `/quiz/${step.quiz}`, cta: "Пройти тест" }
      : step.kind === "cert"
        ? { label: "Тест сдан", h: "Сертификат готов к выдаче", p: `Сертификат ${ACADEMY.org} с вашим именем, номером и проверкой подлинности по QR-коду.`, href: "/certificates", cta: "Получить сертификат" }
        : { label: "Всё пройдено", h: "Курс пройден", p: "Остальные модули доступны по желанию: за них тоже даются опыт и бейджи.", href: "/course", cta: "Все модули" };
  return (
    <section className="hero-card" data-enter aria-labelledby="next-h">
      <div>
        <span className="label">{hi}{text.label.toLowerCase()}</span>
        <h1 id="next-h">{text.h}</h1>
        <p>{text.p}</p>
        <div className="hero-actions">
          <Link className="btn btn--primary" href={text.href}>{text.cta} <IconArrow size={18} /></Link>
        </div>
      </div>
      <div className="thumb thumb-empty" style={{ color: "var(--hero-accent-ink)" }}><IconAward size={96} /></div>
    </section>
  );
}

function CertRow({ kind, s }: { kind: "main" | "partner"; s: Awaited<ReturnType<typeof getState>> }) {
  const r = kind === "main" ? s.certMain : s.certPartner;
  if (!r) return null;
  const have = s.certs.some((c) => c.kind === kind);
  const status = have ? "Получен" : r.ready ? "Готов к выдаче" : r.left.length ? `Осталось глав: ${r.left.length}` : "Осталось сдать тест";
  return (
    <Link href={have || r.ready ? "/certificates" : r.left.length ? "/course" : `/quiz/${kind}`} className="card mod-row">
      <span className={`mod-no${have ? " done" : ""}`}><IconAward /></span>
      <div>
        <h3>{kind === "main" ? `Сертификат: ${ACADEMY.main.certificate}` : `Сертификат: ${ACADEMY.partner.certificate}`}</h3>
        <span className="muted small">{status}{!have && !r.quiz && r.left.length ? " и тест" : ""}</span>
      </div>
      <IconArrow size={18} />
    </Link>
  );
}
