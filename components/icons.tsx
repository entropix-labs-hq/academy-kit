// Иконки интерфейса: линия 1.75, размер по умолчанию 20. Только то, что используется.
type P = { size?: number; className?: string };
const svg = (d: React.ReactNode, { size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {d}
  </svg>
);
export const IconPlay = (p: P) => svg(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />, p);
export const IconFlame = (p: P) => svg(<path d="M12 3c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-2 1-3.5 2-4.5.2 1.5 1 2.5 2 2.5-.5-3 0-5.5.5-8z" fill="currentColor" stroke="none" />, p);
export const IconSpark = (p: P) => svg(<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" /></>, p);
export const IconCheck = (p: P) => svg(<path d="M5 12.5l4.5 4.5L19 7.5" />, p);
export const IconArrow = (p: P) => svg(<path d="M5 12h14M13 6l6 6-6 6" />, { ...p, className: `m-arrow ${p.className ?? ""}` });
export const IconClose = (p: P) => svg(<path d="M6 6l12 12M18 6L6 18" />, p);
export const IconSend = (p: P) => svg(<path d="M5 12l14-7-5 15-3-6z" />, p);
export const IconHome = (p: P) => svg(<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />, p);
export const IconBook = (p: P) => svg(<><path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z" /><path d="M4 20a2 2 0 0 0 2 1h13" /></>, p);
export const IconAward = (p: P) => svg(<><circle cx="12" cy="9" r="6" /><path d="M8.5 14L7 21l5-3 5 3-1.5-7" /></>, p);
export const IconUser = (p: P) => svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, p);
export const IconTeam = (p: P) => svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" /></>, p);
export const IconLock = (p: P) => svg(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>, p);
export const IconStar = (p: P) => svg(<path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.8l-5.3 2.8 1-5.8L3.5 9.7l5.9-.9z" fill="currentColor" stroke="none" />, p);
export const IconBug = (p: P) => svg(<><rect x="7" y="8" width="10" height="12" rx="5" /><path d="M9 8a3 3 0 0 1 6 0M3 13h4M17 13h4M4 7l3 2M20 7l-3 2M4 19l3-2M20 19l-3-2" /></>, p);
export const IconClock = (p: P) => svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, p);
export const IconDownload = (p: P) => svg(<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />, p);
export const IconShield = (p: P) => svg(<><path d="M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>, p);
