import { BrandLockup } from "@/components/logo";
import { ConfirmForm } from "./form";

export const metadata = { title: "Вход по ссылке" };

export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const sp = await searchParams;
  const token = typeof sp.token_hash === "string" ? sp.token_hash : "";
  const type = typeof sp.type === "string" ? sp.type : "";
  const invite = type === "invite", recovery = type === "recovery";
  return (
    <div className="auth-single">
      <div className="auth-box">
        <BrandLockup size={32} />
        <h2>{invite ? "Приглашение в академию" : recovery ? "Новый пароль" : "Вход в академию"}</h2>
        <p className="muted">
          {invite ? "Нажмите кнопку, чтобы принять приглашение. Затем задайте пароль." : recovery ? "Нажмите кнопку и задайте новый пароль." : "Нажмите кнопку, чтобы войти."}
        </p>
        <ConfirmForm token={token} type={type} label={invite ? "Принять приглашение" : recovery ? "Продолжить" : "Войти"} />
      </div>
    </div>
  );
}
