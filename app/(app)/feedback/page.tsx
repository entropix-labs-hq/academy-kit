import { ACADEMY } from "@/academy.config";
import { redirect } from "next/navigation";
import { getMe, hasFeedback, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { FeedbackForms } from "./forms";

export const metadata = { title: "Ошибки и идеи" };

const STATUS: Record<string, string> = { new: "Новое", accepted: "Принято", done: "Сделано", rejected: "Отклонено" };

export default async function Feedback() {
  const me = await requireMe();
  if (!hasFeedback(me)) redirect("/");
  const sb = await supabaseServer();
  const { data } = await sb.from("feedback").select("id, kind, fields, priority, status, created_at, user_id").order("created_at", { ascending: false }).limit(50);
  const viewer = await getMe();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ошибки и идеи</h1>
          <p className="measure">Для {ACADEMY.partner.teams}. Заполните все поля: так ошибку исправят без переписки. Пароли сюда не пишем.</p>
        </div>
      </div>
      <FeedbackForms />
      {data?.length ? (
        <section className="section" aria-labelledby="fh">
          <h2 id="fh">{viewer?.role === "learner" ? "Ваши обращения" : "Обращения команды"}</h2>
          <div className="card table-wrap" style={{ padding: 0 }}>
            <table className="table">
              <thead><tr><th>Что</th><th>Суть</th><th>Статус</th><th>Дата</th></tr></thead>
              <tbody>
                {data.map((f) => {
                  const fl = f.fields as Record<string, string>;
                  return (
                    <tr key={f.id}>
                      <td>{f.kind === "bug" ? `Ошибка ${f.priority ?? ""}` : "Доработка"}</td>
                      <td>{f.kind === "bug" ? `${fl.where}: ${fl.actual}` : fl.want}</td>
                      <td><span className="pill">{STATUS[f.status] ?? f.status}</span></td>
                      <td className="muted small num">{new Date(f.created_at).toLocaleDateString("ru-RU", { timeZone: ACADEMY.timeZone })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
