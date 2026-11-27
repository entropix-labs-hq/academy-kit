"use client";
import { useActionState, useState } from "react";
import { sendFeedback, type ActionState } from "@/app/actions";

const PRIO = [
  { v: "P1", t: "P1: стоит работа у всех", d: "Сервис недоступен, работа встала. Первый ответ 2 часа." },
  { v: "P2", t: "P2: не работает важное, обхода нет", d: "Первый ответ 4 часа." },
  { v: "P3", t: "P3: мешает, но есть обход", d: "Первый ответ 1 рабочий день." },
  { v: "P4", t: "P4: вопрос или настройка", d: "Первый ответ 3 рабочих дня." },
];

function F({ id, label, hint, area }: { id: string; label: string; hint?: string; area?: boolean }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {area ? <textarea className="input" id={id} name={id} placeholder={hint} /> : <input className="input" id={id} name={id} placeholder={hint} />}
    </div>
  );
}

export function FeedbackForms() {
  const [kind, setKind] = useState<"bug" | "idea">("bug");
  const [state, action, pending] = useActionState(sendFeedback, {} as ActionState);
  return (
    <div className="card">
      <div className="auth-switch" role="group" aria-label="Что отправить" style={{ maxWidth: 440, marginBottom: 24 }}>
        <button type="button" aria-pressed={kind === "bug"} onClick={() => setKind("bug")}>Сообщить об ошибке</button>
        <button type="button" aria-pressed={kind === "idea"} onClick={() => setKind("idea")}>Предложить доработку</button>
      </div>
      <form action={action} className="form" key={kind}>
        <input type="hidden" name="kind" value={kind} />
        {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
        {state.info ? <div className="banner ok" role="status">{state.info}</div> : null}
        {kind === "bug" ? (
          <>
            <div className="grid grid-2" style={{ gap: 16 }}>
              <F id="where" label="Где" hint="Раздел и подраздел, номер документа или записи" />
              <F id="expected" label="Что ожидали" hint="Например: статус «Утверждено» у всех 42 строк" />
              <F id="steps" label="Что делали, по шагам" hint="1. Открыли… 2. Отметили… 3. Нажали…" area />
              <F id="actual" label="Что получилось" hint="Что именно пошло не так, текст ошибки" area />
            </div>
            <F id="workaround" label="Обходной путь, если есть" hint="Есть обход: это скорее P3" />
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label" style={{ marginBottom: 8 }}>Приоритет</legend>
              <div className="choice-grid">
                {PRIO.map((p) => (
                  <label key={p.v} className="choice" style={{ cursor: "pointer" }}>
                    <span className="row" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start" }}>
                      <input type="radio" name="priority" value={p.v} defaultChecked={p.v === "P3"} style={{ marginTop: 5, flex: "none" }} />
                      <b>{p.t}</b>
                    </span>
                    <span>{p.d}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="muted small">Снимок экрана (Win+Shift+S) пришлите в общий канал с номером отчёта. Одна ошибка, один отчёт.</p>
          </>
        ) : (
          <div className="grid grid-2" style={{ gap: 16 }}>
            <F id="now" label="Как работаете сейчас" hint="Диспетчер каждое утро 20 минут сводит простой в Excel" area />
            <F id="want" label="Что хотите получить" hint="Отчёт по простою с группировкой по клиенту" area />
            <F id="benefit" label="Какая польза" hint="20 минут в день, меньше ошибок" />
          </div>
        )}
        <div><button className="btn btn--primary" type="submit" disabled={pending}>{pending ? "Отправляем…" : kind === "bug" ? "Отправить отчёт" : "Отправить предложение"}</button></div>
      </form>
    </div>
  );
}
