// Логотип академии: знак (кнопка «play» на плитке акцентного цвета) и надпись из academy.config.ts.
// Свой логотип: замените BrandIcon своим SVG, а MARK в components/mark.ts (знак для сертификата и превью) своим контуром.
import { ACADEMY } from "@/academy.config";
import { MARK } from "./mark";

export { MARK };

/** Иконка: знак на плитке акцентного цвета. Цвета из токенов --btn-bg и --btn-fg. */
export function BrandIcon({ size = 32 }: { size?: number }) {
  return (
    <svg className="brand-icon" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <rect width="48" height="48" rx="11" style={{ fill: "var(--accent)" }} />
      <path d={MARK} style={{ fill: "var(--on-accent)" }} />
    </svg>
  );
}

/** Шапка: знак + слово из ACADEMY.logo + подпись. */
export function BrandLockup({ sub = ACADEMY.logo.sub, size = 34 }: { sub?: string | null; size?: number }) {
  return (
    <span className="brand-lockup">
      <BrandIcon size={size} />
      <span className="brand-text">
        <span className="brand-wm" style={{ fontSize: Math.round(size * 0.64) }}>{ACADEMY.logo.word}</span>
        {sub ? <span className="brand-sub">{sub}</span> : null}
      </span>
    </span>
  );
}
