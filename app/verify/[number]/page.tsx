import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { IconShield } from "@/components/icons";
import { BrandLockup } from "@/components/logo";
import { fmtLongDate } from "@/lib/cert-pdf";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Проверка сертификата", robots: { index: false } };

const KINDS: Record<string, string> = { main: ACADEMY.main.certificate, partner: ACADEMY.partner.certificate };

/** Открыта без входа: показывает только то, что напечатано в сертификате. */
export default async function Verify({ params }: PageProps<"/verify/[number]">) {
  const { number } = await params;
  const sb = await supabaseServer();
  const { data } = await sb.rpc("verify_certificate", { cert_number: decodeURIComponent(number) });
  const c = Array.isArray(data) ? data[0] : null;
  return (
    <div className="auth-single">
      <div className="auth-box verify" style={{ maxWidth: 560 }}>
        <BrandLockup size={32} />
        {c && c.valid ? (
          <>
            <div className="banner ok" style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <IconShield /> Сертификат подлинный и действует
            </div>
            <div className="stack">
              <span className="label">Номер {c.number}</span>
              <h2>{c.full_name}</h2>
              <p>{KINDS[c.kind] ?? c.kind}</p>
              {c.company_name ? <p className="muted">Компания: {c.company_name}</p> : null}
              <p className="muted">Выдан {fmtLongDate(new Date(c.issued_at))}. Выдал: {ACADEMY.org}, подпись {ACADEMY.signer}.</p>
            </div>
          </>
        ) : c ? (
          <div className="banner bad">Сертификат {c.number} отозван и больше не действует.</div>
        ) : (
          <>
            <div className="banner bad">Сертификат с номером {decodeURIComponent(number)} не найден.</div>
            <p className="muted">Проверьте номер: он напечатан под QR-кодом и выглядит так: EL-SUP-2026-0001.</p>
          </>
        )}
        <p className="small muted">
          {ACADEMY.name} учит работе в {ACADEMY.productIn}. <Link className="link" href="/login">Вход для учеников</Link>
        </p>
      </div>
    </div>
  );
}
