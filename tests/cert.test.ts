import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { certificatePdf, fmtLongDate } from "@/lib/cert-pdf";

describe("PDF сертификата", () => {
  it("собирается с кириллицей, латиницей и QR", async () => {
    const pdf = await certificatePdf({
      number: "EX-MAIN-2026-0001",
      kind: "main",
      fullName: "Айгерим Нурлановна Сатпаева",
      company: "ТОО «Пример Сервис»",
      track: "Работа с заявками",
      issuedAt: new Date("2026-11-27T10:00:00Z"),
      verifyUrl: "https://academy.example.com/verify/EX-MAIN-2026-0001",
    });
    expect(pdf.length).toBeGreaterThan(5000);
    // CERT_OUT=путь.pdf npm test — сохранить PDF, чтобы посмотреть глазами.
    if (process.env.CERT_OUT) writeFileSync(process.env.CERT_OUT, pdf);
  });
  it("дата в часовом поясе академии", () => {
    expect(fmtLongDate(new Date("2026-11-27T10:00:00Z"))).toBe("27 ноября 2026 г.");
  });
});
