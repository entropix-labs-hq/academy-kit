import { BrandLockup } from "@/components/logo";
import { signOut } from "../actions";

export const metadata = { title: "Нет доступа" };

export default function NoAccess() {
  return (
    <div className="auth-single">
      <div className="auth-box">
        <BrandLockup size={32} />
        <h2>Доступа пока нет</h2>
        <p className="muted">В академию входят по приглашению. Попросите администратора в вашей компании пригласить вас на этот адрес почты.</p>
        <form action={signOut}>
          <button className="btn btn--secondary btn--block" type="submit">Выйти</button>
        </form>
      </div>
    </div>
  );
}
