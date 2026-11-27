import { ACADEMY } from "@/academy.config";
import { redirect } from "next/navigation";
import { InviteForm } from "@/components/invite-form";
import { BLOCK1_TRACKS, MODULES, TRACKS } from "@/lib/content";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtTime } from "@/lib/video";
import { CompanyForm, FeedbackStatus, PartnerToggle, VideoForm } from "./forms";

export const metadata = { title: "Управление" };

const monthAgo = () => new Date(Date.now() - 30 * 86400_000).toISOString();

/** Раздел команды академии: компании, приглашения, видео модулей, формы Партнёров, расход помощника. */
export default async function Admin() {
  const me = await requireMe();
  if (me.role !== "staff") redirect("/");
  const sb = await supabaseServer();
  const month = monthAgo();
  const [companies, people, videos, feedback, ai] = await Promise.all([
    sb.from("companies").select("id, name, country, is_partner").order("name"),
    sb.from("profiles").select("id, company_id, active"),
    sb.from("videos").select("module_key, provider, src, chapters, duration, updated_at"),
    sb.from("feedback").select("id, kind, fields, priority, status, created_at, company_id").order("created_at", { ascending: false }).limit(30),
    sb.from("ai_messages").select("cost_usd, input_tokens, output_tokens, cache_read_tokens").gte("created_at", month),
  ]);
  const count = (id: string) => (people.data ?? []).filter((p) => p.company_id === id && p.active).length;
  const cname = (id: string | null) => (companies.data ?? []).find((c) => c.id === id)?.name ?? "";
  const aiCost = (ai.data ?? []).reduce((a, r) => a + Number(r.cost_usd), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Управление академией</h1>
          <p className="measure">Компании и приглашения, видео модулей, обращения Партнёров и расход помощника.</p>
        </div>
        <div className="row">
          <span className="pill">Учеников: {(people.data ?? []).filter((p) => p.active).length}</span>
          <span className="pill pill--accent">{ACADEMY.assistant} за 30 дней: {(ai.data ?? []).length} вопросов · ${aiCost.toFixed(2)}</span>
        </div>
      </div>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card" aria-labelledby="co-h">
          <h2 id="co-h" style={{ marginBottom: 16 }}>Компании</h2>
          {!(companies.data ?? []).length ? (
            <p className="muted" style={{ marginBottom: 16 }}>Компаний пока нет. Добавьте первую ниже, затем пригласите её администратора справа.</p>
          ) : null}
          <table className="table" style={{ marginBottom: 16, display: (companies.data ?? []).length ? undefined : "none" }}>
            <thead><tr><th>Компания</th><th>Учатся</th><th>{ACADEMY.partner.label}</th></tr></thead>
            <tbody>
              {(companies.data ?? []).map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b>{c.country ? <span className="muted small"> · {c.country}</span> : null}</td>
                  <td className="num">{count(c.id)}</td>
                  <td><PartnerToggle id={c.id} value={c.is_partner} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <CompanyForm />
        </section>
        <section className="card" aria-labelledby="in-h">
          <h2 id="in-h" style={{ marginBottom: 16 }}>Пригласить</h2>
          <InviteForm staff companies={(companies.data ?? []).map((c) => ({ id: c.id, name: c.name }))} tracks={BLOCK1_TRACKS.map((k) => ({ key: k, title: TRACKS[k].title }))} />
        </section>
      </div>

      <section className="section" aria-labelledby="v-h">
        <h2 id="v-h">Видео модулей</h2>
        <div className="grid grid-2" style={{ alignItems: "start" }}>
          <div className="card table-wrap" style={{ padding: 0 }}>
            <table className="table">
              <thead><tr><th>Модуль</th><th>Видео</th><th>Глав</th></tr></thead>
              <tbody>
                {MODULES.map((m) => {
                  const v = (videos.data ?? []).find((x) => x.module_key === m.key);
                  return (
                    <tr key={m.key}>
                      <td>{m.block === 2 ? ACADEMY.partner.block : `${m.n}. ${m.title}`}</td>
                      <td>{v ? <span className="pill pill--ok">{v.provider === "youtube" ? "YouTube" : "Файл"} · {fmtTime(Number(v.duration))}</span> : <span className="pill">Заглушка</span>}</td>
                      <td className="num">{v ? `${(v.chapters as unknown[]).length} из ${m.chapters.length}` : m.chapters.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="card">
            <VideoForm modules={MODULES.map((m) => ({ key: m.key, title: m.block === 2 ? `${ACADEMY.partner.block}. ${m.title}` : `${m.n}. ${m.title}` }))} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="f-h">
        <h2 id="f-h">Обращения Партнёров</h2>
        {feedback.data?.length ? (
          <div className="card table-wrap" style={{ padding: 0 }}>
            <table className="table">
              <thead><tr><th>Компания</th><th>Что</th><th>Подробности</th><th>Статус</th></tr></thead>
              <tbody>
                {feedback.data.map((f) => {
                  const fl = f.fields as Record<string, string>;
                  return (
                    <tr key={f.id}>
                      <td>{cname(f.company_id)}<br /><span className="muted small">{new Date(f.created_at).toLocaleString("ru-RU", { timeZone: ACADEMY.timeZone })}</span></td>
                      <td>{f.kind === "bug" ? <span className="pill pill--bad">Ошибка {f.priority}</span> : <span className="pill pill--accent">Доработка</span>}</td>
                      <td className="small">
                        {f.kind === "bug" ? (
                          <>
                            <b>{fl.where}</b><br />Шаги: {fl.steps}<br />Ожидали: {fl.expected}<br />Получилось: {fl.actual}{fl.workaround ? <><br />Обход: {fl.workaround}</> : null}
                          </>
                        ) : (
                          <>
                            Сейчас: {fl.now}<br /><b>Хотим: {fl.want}</b><br />Польза: {fl.benefit}
                          </>
                        )}
                      </td>
                      <td><FeedbackStatus id={f.id} value={f.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card empty">Обращений пока нет.</div>
        )}
      </section>
    </>
  );
}
