"use client";
import { useActionState } from "react";
import { invite, type ActionState } from "@/app/actions";

export function InviteForm(p: { staff: boolean; companies?: { id: string; name: string }[]; tracks: { key: string; title: string }[] }) {
  const [state, action, pending] = useActionState(invite, {} as ActionState);
  return (
    <form action={action} className="form">
      {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
      {state.info ? (
        <div className="banner ok" role="status">
          {state.info} {state.link ? <a className="link" href={state.link} style={{ wordBreak: "break-all" }}>{state.link}</a> : null}
        </div>
      ) : null}
      <div className="grid grid-2" style={{ gap: 16 }}>
        <div className="field">
          <label htmlFor="inv-email">Рабочая почта</label>
          <input className="input" id="inv-email" name="email" type="email" autoComplete="off" required />
        </div>
        <div className="field">
          <label htmlFor="inv-name">Имя и фамилия</label>
          <input className="input" id="inv-name" name="name" autoComplete="off" />
        </div>
        {p.staff ? (
          <>
            <div className="field">
              <label htmlFor="inv-company">Компания</label>
              <select className="input" id="inv-company" name="company" defaultValue="">
                <option value="">Без компании (только для команды академии)</option>
                {p.companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="inv-role">Роль</label>
              <select className="input" id="inv-role" name="role" defaultValue="company_admin">
                <option value="company_admin">Администратор компании</option>
                <option value="learner">Ученик</option>
                <option value="staff">Команда академии</option>
              </select>
            </div>
          </>
        ) : null}
        <div className="field">
          <label htmlFor="inv-track">Направление (подсказка, человек сможет сменить)</label>
          <select className="input" id="inv-track" name="track" defaultValue="">
            <option value="">Выберет сам</option>
            {p.tracks.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
          </select>
        </div>
      </div>
      <div><button className="btn btn--primary" type="submit" disabled={pending}>{pending ? "Отправляем…" : "Отправить приглашение"}</button></div>
    </form>
  );
}
