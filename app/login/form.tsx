"use client";
import { useActionState, useState } from "react";
import { sendLink, signIn, type FormState } from "./actions";

export function LoginForm() {
  const [mode, setMode] = useState<"password" | "link">("password");
  const [pwState, pwAction, pwPending] = useActionState(signIn, {} as FormState);
  const [lnState, lnAction, lnPending] = useActionState(sendLink, {} as FormState);
  return (
    <div className="auth-box">
      <div>
        <h2>Вход в академию</h2>
        <p className="muted" style={{ marginTop: 8 }}>Доступ по приглашению. Первый раз? Выберите «По ссылке» и введите почту из приглашения.</p>
      </div>
      <div className="auth-switch" role="group" aria-label="Способ входа">
        <button type="button" aria-pressed={mode === "password"} onClick={() => setMode("password")}>С паролем</button>
        <button type="button" aria-pressed={mode === "link"} onClick={() => setMode("link")}>По ссылке</button>
      </div>
      {mode === "password" ? (
        <form action={pwAction} className="form" noValidate>
          {pwState.error ? <div className="banner bad" role="alert">{pwState.error}</div> : null}
          <div className="field">
            <label htmlFor="email">Рабочая почта</label>
            <input className="input" id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Пароль</label>
            <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button className="btn btn--primary btn--block" type="submit" disabled={pwPending}>{pwPending ? "Входим…" : "Войти"}</button>
          <button className="btn btn--ghost" type="button" onClick={() => setMode("link")}>Забыли пароль?</button>
        </form>
      ) : (
        <form action={lnAction} className="form" noValidate>
          {lnState.error ? <div className="banner bad" role="alert">{lnState.error}</div> : null}
          {lnState.info ? <div className="banner ok" role="status">{lnState.info}</div> : null}
          {lnState.link ? (
            <div className="banner accent">
              Почта не подключена, ссылка для проверки: <a className="link" href={lnState.link}>войти</a>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="email2">Рабочая почта</label>
            <input className="input" id="email2" name="email" type="email" autoComplete="email" required />
          </div>
          <button className="btn btn--primary btn--block" type="submit" name="kind" value="magiclink" disabled={lnPending}>{lnPending ? "Отправляем…" : "Прислать ссылку"}</button>
          <button className="btn btn--ghost" type="submit" name="kind" value="recovery" disabled={lnPending}>Сменить пароль по ссылке</button>
        </form>
      )}
    </div>
  );
}
