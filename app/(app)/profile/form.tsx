"use client";
import { useActionState } from "react";
import { updateProfile, type ActionState } from "@/app/actions";

export function ProfileForm(p: { name: string; email: string; picked: string[]; goal: number; tracks: { key: string; title: string; who: string }[] }) {
  const [state, action, pending] = useActionState(updateProfile, {} as ActionState);
  return (
    <form action={action} className="form">
      {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
      {state.info ? <div className="banner ok" role="status">{state.info}</div> : null}
      <div className="field">
        <label htmlFor="name">Имя и фамилия, как в сертификате</label>
        <input className="input" id="name" name="name" defaultValue={p.name} autoComplete="name" />
      </div>
      <div className="field">
        <span className="label">Почта</span>
        <span>{p.email}</span>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ marginBottom: 8 }}>Направления (можно несколько)</legend>
        <div className="stack" style={{ gap: 8 }}>
          {p.tracks.map((t) => (
            <label key={t.key} className="row" style={{ gap: 10, alignItems: "start", cursor: "pointer" }}>
              <input type="checkbox" name="track" value={t.key} defaultChecked={p.picked.includes(t.key)} style={{ width: 18, height: 18, marginTop: 3, accentColor: "var(--accent)" }} />
              <span><b>{t.title}</b> <span className="muted small">{t.who}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="goal">Цель на день</label>
        <select className="input" id="goal" name="goal" defaultValue={p.goal}>
          {[5, 10, 15, 20].map((g) => <option key={g} value={g}>{g} минут</option>)}
        </select>
      </div>
      <div><button className="btn btn--primary" type="submit" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить"}</button></div>
    </form>
  );
}
