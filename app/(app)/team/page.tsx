import { ACADEMY } from "@/academy.config";
import { redirect } from "next/navigation";
import { InviteForm } from "@/components/invite-form";
import { Bar } from "@/components/ring";
import { BLOCK1_TRACKS, TRACKS, asTracks, isTrack, tracksChapters, tracksTitle } from "@/lib/content";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { CancelInvite } from "./cancel";

export const metadata = { title: "Команда" };

/** Администратор компании видит своих сотрудников: прогресс по направлениям, тесты, сертификаты. Чужих компаний RLS не отдаёт. */
export default async function Team() {
  const me = await requireMe();
  if (me.role !== "company_admin" && me.role !== "staff") redirect("/");
  const sb = await supabaseServer();
  const companyId = me.company?.id;
  const [people, progress, attempts, certs, invites] = await Promise.all([
    sb.from("profiles").select("id, name, email, tracks, role, active, created_at").eq("company_id", companyId ?? "").order("name"),
    sb.from("chapter_progress").select("user_id, chapter_key"),
    sb.from("quiz_attempts").select("user_id, quiz_key, score, total, passed, created_at").order("created_at", { ascending: false }),
    sb.from("certificates").select("user_id, kind, number"),
    sb.from("invites").select("email, name, track, accepted_at, created_at").eq("company_id", companyId ?? "").is("accepted_at", null),
  ]);
  const watched = new Map<string, Set<string>>();
  for (const r of progress.data ?? []) (watched.get(r.user_id) ?? watched.set(r.user_id, new Set()).get(r.user_id)!).add(r.chapter_key);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Команда{me.company ? ` · ${me.company.name}` : ""}</h1>
          <p className="measure">Кто учится, сколько прошёл по своим направлениям и сдал ли аттестацию. Отметка «{ACADEMY.main.badge}» ставится после зачёта.</p>
        </div>
      </div>
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr><th>Сотрудник</th><th>Направления</th><th style={{ minWidth: 180 }}>Прогресс</th><th>Аттестация</th><th>Сертификат</th></tr>
          </thead>
          <tbody>
            {(people.data ?? []).map((p) => {
              const tr = asTracks(p.tracks);
              const need = tracksChapters(tr);
              const w = watched.get(p.id) ?? new Set();
              const d = need.filter((k) => w.has(k)).length;
              const att = (attempts.data ?? []).filter((a) => a.user_id === p.id && a.quiz_key === "main");
              const best = att.find((a) => a.passed) ?? att[0];
              const cert = (certs.data ?? []).find((c) => c.user_id === p.id && c.kind === "main");
              return (
                <tr key={p.id}>
                  <td><b>{p.name || "Без имени"}</b><br /><span className="muted small">{p.email}</span></td>
                  <td>{tr.length ? tracksTitle(tr) : <span className="muted">не выбран</span>}</td>
                  <td>{need.length ? <><Bar pct={(d / need.length) * 100} label={`${p.name}: ${d} из ${need.length}`} /><span className="label">{d} из {need.length} глав</span></> : "–"}</td>
                  <td>{best ? <span className={`pill ${best.passed ? "pill--ok" : "pill--bad"}`}>{best.passed ? ACADEMY.main.badge : "Не сдал"} · {best.score}/{best.total}</span> : <span className="muted">не проходил</span>}</td>
                  <td>{cert ? <a className="link num" href={`/api/cert/${cert.number}`}>{cert.number}</a> : <span className="muted">нет</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="section" aria-labelledby="inv-h">
        <h2 id="inv-h">Пригласить сотрудника</h2>
        <div className="card">
          <InviteForm staff={false} tracks={BLOCK1_TRACKS.map((k) => ({ key: k, title: TRACKS[k].title }))} />
        </div>
        {invites.data?.length ? (
          <div className="card table-wrap" style={{ padding: 0, marginTop: 16 }}>
            <table className="table">
              <thead><tr><th>Ждут первого входа</th><th>Направление</th><th /></tr></thead>
              <tbody>
                {invites.data.map((i) => (
                  <tr key={i.email}>
                    <td>{i.name ? <b>{i.name}</b> : null} <span className="muted">{i.email}</span></td>
                    <td>{isTrack(i.track) ? TRACKS[i.track].title : "выберет сам"}</td>
                    <td style={{ textAlign: "right" }}><CancelInvite email={i.email} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}
