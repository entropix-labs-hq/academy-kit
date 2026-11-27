"use client";
import { useActionState } from "react";
import type { FormState } from "../../login/actions";
import { setPassword } from "../actions";

export function PasswordForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(setPassword, {} as FormState);
  return (
    <form action={action} className="form">
      {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
      <div className="field">
        <label htmlFor="name">Имя и фамилия для сертификата</label>
        <input className="input" id="name" name="name" autoComplete="name" defaultValue={name} />
      </div>
      <div className="field">
        <label htmlFor="password">Пароль</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <div className="field">
        <label htmlFor="repeat">Пароль ещё раз</label>
        <input className="input" id="repeat" name="repeat" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить и продолжить"}</button>
    </form>
  );
}
