import { AiProvider } from "@/components/ai-panel";
import { Header, TabBar } from "@/components/nav";
import { Toasts } from "@/components/toast";
import { chapterMap } from "@/lib/content";
import { getState, hasFeedback, requireMe } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const s = await getState(me);
  const links = [
    { href: "/", label: "Главная", icon: "home" as const },
    { href: "/course", label: "Курс", icon: "book" as const },
    { href: "/certificates", label: "Сертификаты", icon: "award" as const },
    ...(hasFeedback(me) ? [{ href: "/feedback", label: "Ошибки и идеи", icon: "bug" as const }] : []),
    ...(me.role === "company_admin" ? [{ href: "/team", label: "Команда", icon: "team" as const }] : []),
    ...(me.role === "staff" ? [{ href: "/admin", label: "Управление", icon: "team" as const }] : []),
  ];
  const initials = (me.name || me.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <AiProvider name={me.name} chapters={chapterMap()}>
      <div className="shell">
        <a className="skip-link" href="#top">Перейти к содержанию</a>
        <Header links={links} streak={s.streak.current} streakToday={s.streak.today} level={s.level.n} xp={s.xp} initials={initials} />
        <main id="top">
          <div className="wrap">{children}</div>
        </main>
        <TabBar links={links.slice(0, 4)} />
        <Toasts />
      </div>
    </AiProvider>
  );
}
