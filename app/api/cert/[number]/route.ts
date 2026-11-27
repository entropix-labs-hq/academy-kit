// PDF сертификата. Скачать может владелец, администратор его компании и команда академии: доступ проверяет RLS.
import { certificatePdf } from "@/lib/cert-pdf";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(_: Request, ctx: RouteContext<"/api/cert/[number]">) {
  const { number } = await ctx.params;
  const sb = await supabaseServer();
  const { data: c } = await sb.from("certificates").select("number, kind, full_name, company_name, track, issued_at, revoked_at").eq("number", number.toUpperCase()).maybeSingle();
  if (!c || c.revoked_at) return new Response("Сертификат не найден", { status: 404 });
  const pdf = await certificatePdf({
    number: c.number,
    kind: c.kind,
    fullName: c.full_name,
    company: c.company_name,
    track: c.track ?? "",
    issuedAt: new Date(c.issued_at),
    verifyUrl: `${env.appUrl()}/verify/${c.number}`,
  });
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${c.number}.pdf"; filename*=UTF-8''${encodeURIComponent(`Сертификат ${c.number}.pdf`)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
