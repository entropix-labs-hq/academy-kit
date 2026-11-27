"use client";
import { ACADEMY } from "@/academy.config";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAi } from "./ai-panel";
import { IconAward, IconBook, IconBug, IconFlame, IconHome, IconStar, IconTeam } from "./icons";
import { BrandLockup } from "./logo";
import { Orb } from "./orb";

type L = { href: string; label: string; icon: "home" | "book" | "award" | "bug" | "team" };
const ICONS = { home: IconHome, book: IconBook, award: IconAward, bug: IconBug, team: IconTeam };

const current = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/") || (href === "/course" && path.startsWith("/m/")));

export function Header(p: { links: L[]; streak: number; streakToday: boolean; level: number; xp: number; initials: string }) {
  const path = usePathname();
  const ai = useAi();
  const days = p.streak % 10 === 1 && p.streak % 100 !== 11 ? "день" : [2, 3, 4].includes(p.streak % 10) && ![12, 13, 14].includes(p.streak % 100) ? "дня" : "дней";
  return (
    <header className="top">
      <div className="wrap">
        <Link href="/" className="brand-lockup" aria-label={`${ACADEMY.name}, на главную`}>
          <BrandLockup size={32} />
        </Link>
        <nav className="nav-links" aria-label="Разделы">
          {p.links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={current(path, l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <div className="top-right">
          <Link href="/profile" className={`chip${p.streakToday ? "" : " chip--dim"}`} title={p.streakToday ? "Серия дней: сегодня уже занимались" : "Серия дней: посмотрите главу сегодня, чтобы не прервать"}>
            <IconFlame className="flame" size={18} />
            <span className="num">{p.streak}</span>
            <span className="sr-only">{days} подряд</span>
          </Link>
          <Link href="/profile" className="chip chip--xp" title={`Уровень ${p.level}, опыт ${p.xp}`}>
            <IconStar size={16} className="flame" />
            <span className="num">{p.xp}</span>
            <span className="sr-only">очков опыта, уровень {p.level}</span>
          </Link>
          <button type="button" className="ai-btn" onClick={() => ai.open()} aria-label={`Спросить: ${ACADEMY.assistant}`}>
            <Orb size={24} />
            <span>{ACADEMY.assistant}</span>
          </button>
          <Link href="/profile" className="avatar" aria-label="Профиль">{p.initials}</Link>
        </div>
      </div>
    </header>
  );
}

export function TabBar({ links }: { links: L[] }) {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Разделы" style={{ ["--tabs" as string]: links.length }}>
      {links.map((l) => {
        const I = ICONS[l.icon];
        return (
          <Link key={l.href} href={l.href} aria-current={current(path, l.href) ? "page" : undefined}>
            <I size={22} />
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
