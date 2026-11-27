import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/logo";
import { getMe } from "@/lib/data";
import { PasswordForm } from "./form";

export const metadata = { title: "Пароль" };

export default async function SetPasswordPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return (
    <div className="auth-single">
      <div className="auth-box">
        <BrandLockup size={32} />
        <h2>Задайте пароль</h2>
        <p className="muted">{me.password_set ? "Новый пароль для входа в академию." : "Задайте пароль, чтобы дальше входить без письма."} Не короче 10 символов.</p>
        <PasswordForm name={me.name} />
      </div>
    </div>
  );
}
