"use client";
import { ACADEMY } from "@/academy.config";
import { useState } from "react";
import { finishOnboarding } from "../actions";
import { IconArrow, IconFlame, IconPlay, IconSpark, IconStar } from "@/components/icons";
import { BrandLockup } from "@/components/logo";
import { Orb } from "@/components/orb";

type T = { key: string; title: string; who: string; minutes: number };

const GOALS = [
  { v: 5, t: "5 минут", d: "Одна глава в день" },
  { v: 10, t: "10 минут", d: "Две-три главы, курс за неделю" },
  { v: 15, t: "15 минут", d: "Модуль за пару дней" },
  { v: 20, t: "20 минут", d: "Курс за два-три дня" },
];

export function Onboarding(p: { name: string; company: string; partner: boolean; suggested: string[]; tracks: T[] }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>(p.suggested);
  const [goal, setGoal] = useState(10);
  const [name, setName] = useState(p.name);
  const chosen = p.tracks.filter((t) => picked.includes(t.key));
  const toggle = (k: string) => setPicked((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

  return (
    <form action={finishOnboarding} className="onb">
      {picked.map((k) => <input key={k} type="hidden" name="track" value={k} />)}
      <input type="hidden" name="goal" value={goal} />
      <input type="hidden" name="name" value={name} />
      <div className="onb-top">
        <BrandLockup size={30} />
        <div className="onb-steps" aria-label={`Шаг ${step + 1} из 3`}>
          {[0, 1, 2].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}
        </div>
      </div>

      <div className="onb-main">
        {step === 0 ? (
          <>
            <div data-enter>
              <span className="label">Шаг 1 из 3{p.company ? ` · ${p.company}` : ""}</span>
              <h1 style={{ marginTop: 8 }}>Чем вы занимаетесь в компании?</h1>
              <p className="muted measure" style={{ marginTop: 12 }}>
                Отметьте всё, чем занимаетесь: можно несколько. Портал соберёт ваш курс: модуль 1 и видео по каждому направлению. Остальное будет доступно по желанию, выбор можно поменять в профиле.
              </p>
            </div>
            <div className="field" style={{ maxWidth: 420 }}>
              <label htmlFor="name">Имя и фамилия для сертификата</label>
              <input className="input" id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div className="choice-grid" role="group" aria-label="Направления работы">
              {p.tracks.map((t) => (
                <button key={t.key} type="button" className="choice" aria-pressed={picked.includes(t.key)} onClick={() => toggle(t.key)}>
                  <b>{t.title}</b>
                  <span>{t.who}</span>
                  <span className="meta">{t.minutes} мин видео</span>
                </button>
              ))}
            </div>
            {p.partner ? (
              <div className="banner accent">Кроме основного курса вам откроется блок «{ACADEMY.partner.block}» для {ACADEMY.partner.teams} и сертификат по нему.</div>
            ) : null}
            <div className="onb-actions">
              <span className="muted small">{chosen.length ? `Выбрано: ${chosen.map((t) => t.title).join(", ")}. Дальше тест и сертификат.` : "Отметьте хотя бы одно направление."}</span>
              <button type="button" className="btn btn--primary" disabled={!picked.length || !name.trim()} onClick={() => setStep(1)}>
                Дальше <IconArrow size={18} />
              </button>
            </div>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <div data-enter>
              <span className="label">Шаг 2 из 3</span>
              <h1 style={{ marginTop: 8 }}>Сколько времени в день готовы уделять?</h1>
              <p className="muted measure" style={{ marginTop: 12 }}>Занимайтесь каждый день хотя бы одну главу, и серия дней будет расти. Цель можно поменять в профиле.</p>
            </div>
            <div className="choice-grid" role="group" aria-label="Цель на день">
              {GOALS.map((g) => (
                <button key={g.v} type="button" className="choice" aria-pressed={goal === g.v} onClick={() => setGoal(g.v)}>
                  <b>{g.t}</b>
                  <span>{g.d}</span>
                </button>
              ))}
            </div>
            <div className="onb-actions">
              <button type="button" className="btn btn--ghost" onClick={() => setStep(0)}>Назад</button>
              <button type="button" className="btn btn--primary" onClick={() => setStep(2)}>
                Дальше <IconArrow size={18} />
              </button>
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div data-enter>
              <span className="label">Шаг 3 из 3</span>
              <h1 style={{ marginTop: 8 }}>Как устроена академия</h1>
              <p className="muted measure" style={{ marginTop: 12 }}>Три вещи, которые пригодятся с первого дня.</p>
            </div>
            <div className="tour">
              <div className="card">
                <span className="step-no"><IconPlay size={16} /></span>
                <h3>Следующий шаг на главной</h3>
                <p className="muted">Главная всегда показывает, что смотреть дальше, и запоминает место, где вы остановились. Под каждым видео короткая памятка главы.</p>
              </div>
              <div className="card">
                <span className="step-no" style={{ background: "transparent" }}><Orb size={36} /></span>
                <h3>{ACADEMY.assistant} в шапке</h3>
                <p className="muted">Спросите обычными словами, например «как оформить замещение». Помощник ответит и откроет нужную главу на нужной минуте.</p>
              </div>
              <div className="card">
                <span className="step-no"><IconStar size={16} /></span>
                <h3>Опыт, серия и сертификат</h3>
                <p className="muted">
                  За главы и тесты даётся опыт, за дни подряд растёт серия <IconFlame size={14} className="flame" />. После курса короткий тест и сертификат {ACADEMY.org}.
                </p>
              </div>
            </div>
            <div className="onb-actions">
              <button type="button" className="btn btn--ghost" onClick={() => setStep(1)}>Назад</button>
              <div className="row">
                <button type="submit" name="start" value="home" className="btn btn--secondary">На главную</button>
                <button type="submit" name="start" value="video" className="btn btn--primary">
                  <IconSpark size={18} /> Смотреть «Первые шаги»
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </form>
  );
}
