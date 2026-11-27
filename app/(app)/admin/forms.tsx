"use client";
import { ACADEMY } from "@/academy.config";
import { useActionState, useTransition } from "react";
import { createCompany, saveVideo, setFeedbackStatus, togglePartner, type ActionState } from "@/app/actions";

export function CompanyForm() {
  const [state, action, pending] = useActionState(createCompany, {} as ActionState);
  return (
    <form action={action} className="form">
      {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
      {state.info ? <div className="banner ok" role="status">{state.info}</div> : null}
      <div className="grid grid-2" style={{ gap: 12 }}>
        <div className="field">
          <label htmlFor="co-name">Новая компания</label>
          <input className="input" id="co-name" name="name" placeholder="ТОО «Пример Транс»" />
        </div>
        <div className="field">
          <label htmlFor="co-country">Страна</label>
          <input className="input" id="co-country" name="country" placeholder="Казахстан" />
        </div>
      </div>
      <label className="row small"><input type="checkbox" name="partner" /> {ACADEMY.partner.label}: команде откроется блок «{ACADEMY.partner.block}»</label>
      <div><button className="btn btn--secondary" type="submit" disabled={pending}>Добавить компанию</button></div>
    </form>
  );
}

export function PartnerToggle({ id, value }: { id: string; value: boolean }) {
  const [pending, start] = useTransition();
  return (
    <label className="row small">
      <input type="checkbox" defaultChecked={value} disabled={pending} onChange={(e) => start(() => togglePartner(id, e.target.checked))} />
      {value ? "да" : "нет"}
    </label>
  );
}

export function FeedbackStatus({ id, value }: { id: string; value: string }) {
  const [pending, start] = useTransition();
  return (
    <select className="input" style={{ minHeight: 40, padding: "6px 10px" }} defaultValue={value} disabled={pending} onChange={(e) => start(() => setFeedbackStatus(id, e.target.value))} aria-label="Статус">
      <option value="new">Новое</option>
      <option value="accepted">Принято</option>
      <option value="done">Сделано</option>
      <option value="rejected">Отклонено</option>
    </select>
  );
}

export function VideoForm({ modules }: { modules: { key: string; title: string }[] }) {
  const [state, action, pending] = useActionState(saveVideo, {} as ActionState);
  return (
    <form action={action} className="form">
      <h3>Загрузить или заменить видео</h3>
      <p className="muted small">Ссылка на ролик, содержимое chapters.txt (формат в content/README.md) и файл субтитров .vtt.</p>
      {state.error ? <div className="banner bad" role="alert">{state.error}</div> : null}
      {state.info ? <div className="banner ok" role="status">{state.info}</div> : null}
      <div className="field">
        <label htmlFor="v-module">Модуль</label>
        <select className="input" id="v-module" name="module" defaultValue="m1">
          {modules.map((m) => <option key={m.key} value={m.key}>{m.title}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="v-src">Ссылка на YouTube или путь к файлу</label>
        <input className="input" id="v-src" name="source" placeholder="https://youtu.be/… или /video/m1.mp4" />
      </div>
      <div className="field">
        <label htmlFor="v-ch">Главы (chapters.txt)</label>
        <textarea className="input" id="v-ch" name="chapters" rows={6} placeholder={"0:00 Начало\n0:05 1. Что такое Пример\n0:46 2. Главный экран"} />
      </div>
      <div className="grid grid-2" style={{ gap: 12 }}>
        <div className="field">
          <label htmlFor="v-vtt">Субтитры .vtt</label>
          <input className="input" id="v-vtt" name="vtt" type="file" accept=".vtt,text/vtt" />
        </div>
        <div className="field">
          <label htmlFor="v-dur">Длительность, секунды</label>
          <input className="input" id="v-dur" name="duration" inputMode="decimal" placeholder="по «Что дальше»" />
        </div>
      </div>
      <label className="row small"><input type="checkbox" name="burned" defaultChecked /> Субтитры уже вшиты в видео (не показывать поверх)</label>
      <div><button className="btn btn--primary" type="submit" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить видео"}</button></div>
    </form>
  );
}
