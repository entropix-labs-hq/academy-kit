import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { IconDownload, IconShield } from "@/components/icons";
import { MARK } from "@/components/logo";
import { Bar } from "@/components/ring";
import { getState, isPartner, requireMe } from "@/lib/data";
import { fmtLongDate } from "@/lib/cert-pdf";
import { IssueButton } from "./issue";

export const metadata = { title: "Сертификаты" };

const KINDS = { main: ACADEMY.main.certificate, partner: ACADEMY.partner.certificate } as const;

export default async function Certificates() {
  const me = await requireMe();
  const s = await getState(me);
  const kinds: ("main" | "partner")[] = isPartner(me) ? ["main", "partner"] : ["main"];
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Сертификаты</h1>
          <p className="measure">Сертификат выдаёт {ACADEMY.org}. В PDF ваше имя, дата, номер и QR-код: по нему любой может проверить подлинность.</p>
        </div>
      </div>
      <div className="stack">
        {kinds.map((k) => {
          const cert = s.certs.find((c) => c.kind === k);
          const r = k === "main" ? s.certMain : s.certPartner!;
          const pct = r.need.length ? ((r.need.length - r.left.length) / r.need.length) * 100 : 0;
          return (
            <section key={k} className="card cert-card" aria-labelledby={`c-${k}`}>
              <div className="cert-mini" aria-hidden="true">
                <svg viewBox="8 8 32 32" width="40" height="40"><path d={MARK} style={{ fill: "var(--hero-accent)" }} /></svg>
              </div>
              <div className="stack">
                <span className="label">{k === "main" ? "Основной курс · модуль 1, ваши направления и аттестация" : `${ACADEMY.partner.block} · все главы и тест`}</span>
                <h2 id={`c-${k}`}>{KINDS[k]}</h2>
                {cert ? (
                  <>
                    <p className="muted">Выдан {fmtLongDate(new Date(cert.issued_at))} на имя {cert.full_name}. Номер <b className="num">{cert.number}</b>.</p>
                    <div className="row">
                      <a className="btn btn--primary" href={`/api/cert/${cert.number}`} download>
                        <IconDownload size={18} /> Скачать PDF
                      </a>
                      <Link className="btn btn--secondary" href={`/verify/${cert.number}`}>
                        <IconShield size={18} /> Страница проверки
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ maxWidth: 420 }}>
                      <Bar pct={pct} label="Главы для сертификата" />
                      <p className="label" style={{ marginTop: 8 }}>
                        Главы: {r.need.length - r.left.length} из {r.need.length} · тест: {r.quiz ? "сдан" : "не сдан"}
                      </p>
                    </div>
                    {r.ready ? (
                      <IssueButton kind={k} name={me.name} />
                    ) : (
                      <div className="row">
                        {r.left.length ? <Link className="btn btn--primary" href="/">Смотреть дальше</Link> : null}
                        {!r.quiz ? <Link className={`btn ${r.left.length ? "btn--secondary" : "btn--primary"}`} href={`/quiz/${k}`}>Пройти тест</Link> : null}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
