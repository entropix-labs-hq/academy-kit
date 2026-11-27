import { ACADEMY } from "@/academy.config";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/logo";
import { Orb } from "@/components/orb";
import { BLOCK1_TRACKS, CHAPTER, trackChapters } from "@/lib/content";
import { getMe } from "@/lib/data";
import { LoginForm } from "./form";

export const metadata = { title: "Вход" };

export default async function LoginPage() {
  const me = await getMe();
  if (me?.active) redirect("/");
  // Длительность курса одной роли по оценкам из файла курса.
  const mins = BLOCK1_TRACKS.map((k) => Math.max(1, Math.round(trackChapters(k).reduce((a, c) => a + (CHAPTER[c].est ?? 60), 0) / 60)));
  const lo = Math.min(...mins), hi = Math.max(...mins);
  return (
    <div className="auth">
      <section className="auth-hero" aria-labelledby="hero-h">
        <Orb size={560} dense />
        <BrandLockup size={36} />
        <div data-enter style={{ position: "relative" }}>
          <h1 id="hero-h">Обучение работе в {ACADEMY.productIn}</h1>
          <p className="lead">Короткие видео по вашей роли, памятки под каждой главой и {ACADEMY.assistant}, который отвечает со ссылкой на нужную минуту.</p>
        </div>
        <div className="auth-facts">
          <div><b>{lo === hi ? `${lo} мин` : `${lo}–${hi} мин`}</b><span>видео на одну роль</span></div>
          <div><b>{BLOCK1_TRACKS.length} {BLOCK1_TRACKS.length === 1 ? "направление" : BLOCK1_TRACKS.length < 5 ? "направления" : "направлений"}</b><span>по ролям в команде</span></div>
          <div><b>Сертификат</b><span>{ACADEMY.org} с проверкой по QR</span></div>
        </div>
      </section>
      <div className="auth-pane">
        <LoginForm />
      </div>
    </div>
  );
}
