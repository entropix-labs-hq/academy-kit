import "server-only";
// PDF сертификата: A4 альбомный, имя, курс, дата, номер, QR-код на страницу проверки.
// Шрифты Geologica и IBM Plex Sans (OFL) из пакетов @fontsource: в них латиница и кириллица
// лежат в разных файлах, поэтому строка рисуется отрезками своим шрифтом.
import fontkit from "@pdf-lib/fontkit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { ACADEMY } from "@/academy.config";
import { MARK } from "@/components/mark";

const FONT_DIR = join(process.cwd(), "node_modules", "@fontsource");
const font = (pkg: string, file: string) => readFileSync(join(FONT_DIR, pkg, "files", file));

const INK = rgb(0.067, 0.071, 0.086);
const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const GRAPHITE = hex(ACADEMY.colors.dark);
const GOLD = hex(ACADEMY.colors.accentLight);
const GOLD_DARK = hex(ACADEMY.colors.accent);
const MUTED = rgb(0.36, 0.37, 0.4);
const PAPER = rgb(0.984, 0.98, 0.965);
const LINE = rgb(0.86, 0.85, 0.82);

type Pair = { cyr: PDFFont; lat: PDFFont };
const isCyr = (ch: string) => /[Ѐ-ӿ№]/.test(ch);

function runs(text: string) {
  const out: { cyr: boolean; s: string }[] = [];
  for (const ch of text) {
    const c = isCyr(ch);
    if (out.length && out.at(-1)!.cyr === c) out.at(-1)!.s += ch;
    else out.push({ cyr: c, s: ch });
  }
  return out;
}
const width = (f: Pair, text: string, size: number) => runs(text).reduce((w, r) => w + (r.cyr ? f.cyr : f.lat).widthOfTextAtSize(r.s, size), 0);
function draw(page: PDFPage, f: Pair, text: string, x: number, y: number, size: number, color = INK) {
  for (const r of runs(text)) {
    const fnt = r.cyr ? f.cyr : f.lat;
    page.drawText(r.s, { x, y, size, font: fnt, color });
    x += fnt.widthOfTextAtSize(r.s, size);
  }
}
/** Уменьшить кегль, пока строка не влезет в ширину. */
function fit(f: Pair, text: string, size: number, max: number) {
  let s = size;
  while (s > 12 && width(f, text, s) > max) s -= 1;
  return s;
}

export type CertData = { number: string; kind: "main" | "partner"; fullName: string; company: string; track: string; issuedAt: Date; verifyUrl: string };

const TITLE = { main: ACADEMY.main.certificate, partner: ACADEMY.partner.certificate };
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
/** «27 ноября 2026 г.» в часовом поясе академии. */
export const fmtLongDate = (d: Date) => {
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: ACADEMY.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y} г.`;
};

export async function certificatePdf(c: CertData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Сертификат ${c.number}`);
  pdf.setAuthor(ACADEMY.org);
  pdf.setSubject(TITLE[c.kind]);
  const emb = (pkg: string, file: string) => pdf.embedFont(font(pkg, file), { subset: true });
  const display: Pair = { cyr: await emb("geologica", "geologica-cyrillic-700-normal.woff"), lat: await emb("geologica", "geologica-latin-700-normal.woff") };
  const body: Pair = { cyr: await emb("ibm-plex-sans", "ibm-plex-sans-cyrillic-400-normal.woff"), lat: await emb("ibm-plex-sans", "ibm-plex-sans-latin-400-normal.woff") };
  const semi: Pair = { cyr: await emb("ibm-plex-sans", "ibm-plex-sans-cyrillic-600-normal.woff"), lat: await emb("ibm-plex-sans", "ibm-plex-sans-latin-600-normal.woff") };

  const W = 841.89, H = 595.28;
  const page = pdf.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PAPER });

  // Тёмная полоса со знаком академии слева.
  const band = 214;
  page.drawRectangle({ x: 0, y: 0, width: band, height: H, color: GRAPHITE });
  page.drawSvgPath("M11 0H37Q48 0 48 11V37Q48 48 37 48H11Q0 48 0 37V11Q0 0 11 0Z", { x: 40, y: H - 56, scale: 80 / 48, color: GOLD });
  page.drawSvgPath(MARK, { x: 40, y: H - 56, scale: 80 / 48, color: GRAPHITE });
  draw(page, display, ACADEMY.logo.word, 40, 196, fit(display, ACADEMY.logo.word, 40, band - 64), GOLD);
  draw(page, body, ACADEMY.logo.sub, 40, 172, 16, rgb(0.85, 0.85, 0.87));
  draw(page, body, ACADEMY.org, 40, 56, fit(body, ACADEMY.org, 12, band - 64), rgb(0.62, 0.63, 0.66));
  if (ACADEMY.site) draw(page, body, ACADEMY.site, 40, 40, 10, rgb(0.5, 0.51, 0.54));

  const x = band + 56, max = W - x - 56;
  draw(page, semi, "СЕРТИФИКАТ", x, H - 92, 13, GOLD_DARK);
  draw(page, display, TITLE[c.kind], x, H - 134, fit(display, TITLE[c.kind], 26, max), INK);

  draw(page, body, "Подтверждает, что", x, H - 200, 14, MUTED);
  draw(page, display, c.fullName, x, H - 252, fit(display, c.fullName, 40, max), INK);
  page.drawLine({ start: { x, y: H - 270 }, end: { x: x + max, y: H - 270 }, thickness: 0.8, color: LINE });

  const lines = [
    c.kind === "main" ? "прошёл(ла) обучение и сдал(а) аттестацию" : `прошёл(ла) обучение по программе «${ACADEMY.partner.block}» и сдал(а) тест`,
    [c.company && `Компания: ${c.company}`, c.track && `Направление: ${c.track}`].filter(Boolean).join(" · "),
  ].filter(Boolean);
  lines.forEach((l, i) => draw(page, body, l, x, H - 300 - i * 22, fit(body, l, 14, max), i ? MUTED : INK));

  // Подпись и дата.
  const sy = 120;
  page.drawLine({ start: { x, y: sy + 26 }, end: { x: x + 200, y: sy + 26 }, thickness: 0.8, color: INK });
  draw(page, semi, ACADEMY.signer, x, sy + 8, fit(semi, ACADEMY.signer, 12, 220), INK);
  draw(page, body, ACADEMY.org, x, sy - 8, fit(body, ACADEMY.org, 11, 220), MUTED);
  draw(page, semi, fmtLongDate(c.issuedAt), x + 240, sy + 8, 12, INK);
  draw(page, body, "Дата выдачи", x + 240, sy - 8, 11, MUTED);

  // QR и номер для проверки подлинности.
  const qr = QRCode.create(c.verifyUrl, { errorCorrectionLevel: "M" });
  const n = qr.modules.size, qs = 92, cell = qs / n, qx = W - 56 - qs, qy = 84;
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (qr.modules.get(r, col)) page.drawRectangle({ x: qx + col * cell, y: qy + qs - (r + 1) * cell, width: cell + 0.05, height: cell + 0.05, color: INK });
  }
  const numW = width(semi, c.number, 12);
  draw(page, semi, c.number, qx + qs - numW, qy - 18, 12, INK);
  const hint = "Проверить подлинность: наведите камеру на код";
  draw(page, body, hint, qx + qs - width(body, hint, 9), qy - 32, 9, MUTED);

  return pdf.save();
}
