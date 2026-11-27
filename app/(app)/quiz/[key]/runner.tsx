"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { submitQuiz, type QuizResult } from "@/app/actions";
import { IconArrow, IconAward, IconPlay } from "@/components/icons";
import { Bar } from "@/components/ring";
import { toast } from "@/components/toast";
import type { PublicQuiz } from "@/lib/quiz";
import { chapterHref, type ChapterMap } from "@/lib/video";

type Result = QuizResult;

export function QuizRunner({ quiz, chapters, passedBefore, last, left }: { quiz: PublicQuiz; chapters: ChapterMap; passedBefore: boolean; last: { score: number; total: number } | null; left: number }) {
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const q = quiz.questions[i];

  if (!started && !result) {
    return (
      <div className="quiz">
        <div className="card" data-enter>
          <span className="label">{quiz.questions.length} вопросов · зачёт от {quiz.pass} верных</span>
          <h1 style={{ margin: "8px 0 12px" }}>{quiz.title}</h1>
          <p className="muted">Вопросы о действиях в работе, а не о терминах. Если ошибётесь, портал покажет главы, которые стоит пересмотреть, и тест можно пройти снова.</p>
          {passedBefore ? <div className="banner ok" style={{ marginTop: 16 }}>Тест уже сдан. Можно пройти ещё раз для себя.</div> : last ? <div className="banner" style={{ marginTop: 16 }}>Прошлая попытка: {last.score} из {last.total}.</div> : null}
          {left ? <div className="banner accent" style={{ marginTop: 16 }}>В ваших направлениях осталось глав: {left}. Тест можно сдать и сейчас, а сертификат откроется, когда главы будут просмотрены.</div> : null}
          <div className="row" style={{ marginTop: 24 }}>
            <button type="button" className="btn btn--primary" onClick={() => setStarted(true)}>Начать тест <IconArrow size={18} /></button>
          </div>
        </div>
      </div>
    );
  }

  if (result && "score" in result) {
    return (
      <div className="quiz">
        <div className="card result" data-enter>
          <span style={{ color: result.passed ? "var(--accent)" : "var(--muted)" }}><IconAward size={56} /></span>
          <div className="score num">{result.score}<span className="muted" style={{ fontSize: 32 }}> / {result.total}</span></div>
          <h2>{result.passed ? "Зачёт" : "Пока не зачёт"}</h2>
          <p className="muted measure">{result.passed ? (left ? `Осталось досмотреть глав: ${left}, и сертификат будет ваш.` : "Сертификат готов к выдаче.") : `Нужно ${result.pass} верных ответов. Пересмотрите главы ниже и попробуйте снова.`}</p>
          {result.review.length ? (
            <div className="stack" style={{ width: "100%", maxWidth: 480, textAlign: "left", marginTop: 8 }}>
              {result.review.map((k) => (
                <Link key={k} href={chapterHref(k)} className="card card--link" style={{ padding: 14, display: "flex", gap: 12, alignItems: "center" }}>
                  <IconPlay size={16} /> <span>{chapters[k]?.code}. {chapters[k]?.title}</span>
                </Link>
              ))}
            </div>
          ) : null}
          <div className="row" style={{ marginTop: 16, justifyContent: "center" }}>
            {result.passed && !left ? <Link className="btn btn--primary" href="/certificates">Получить сертификат <IconArrow size={18} /></Link> : null}
            {!result.passed ? (
              <button type="button" className="btn btn--primary" onClick={() => { setResult(null); setAnswers({}); setI(0); setStarted(true); }}>Пройти снова</button>
            ) : null}
            <Link className="btn btn--secondary" href="/">На главную</Link>
          </div>
        </div>
      </div>
    );
  }

  const chosen = answers[q.id];
  const lastQ = i === quiz.questions.length - 1;
  return (
    <div className="quiz">
      <div>
        <div className="between" style={{ marginBottom: 8 }}>
          <span className="label">Вопрос {i + 1} из {quiz.questions.length}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => (i ? setI(i - 1) : setStarted(false))}>Назад</button>
        </div>
        <Bar pct={((i + (chosen != null ? 1 : 0)) / quiz.questions.length) * 100} label="Прогресс теста" />
      </div>
      <div className="card" key={q.id} data-enter>
        <h2 style={{ marginBottom: 20 }}>{q.text}</h2>
        <div className="opts" role="radiogroup" aria-label={q.text}>
          {q.options.map((o, idx) => (
            <button key={o} type="button" className="opt" role="radio" aria-checked={chosen === idx} onClick={() => setAnswers({ ...answers, [q.id]: idx })}>
              {o}
            </button>
          ))}
        </div>
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        {result && "error" in result ? <span className="field__error">{result.error}</span> : null}
        <button
          type="button"
          className="btn btn--primary"
          disabled={chosen == null || pending}
          onClick={() => {
            if (!lastQ) return setI(i + 1);
            start(async () => {
              const r = await submitQuiz(quiz.key, answers);
              setResult(r);
              if ("passed" in r && r.passed && r.xp) toast({ xp: r.xp, text: "Тест сдан, новый бейдж" });
            });
          }}
        >
          {lastQ ? (pending ? "Проверяем…" : "Завершить") : "Следующий вопрос"} <IconArrow size={18} />
        </button>
      </div>
    </div>
  );
}
