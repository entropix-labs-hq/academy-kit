"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "../../login/actions";
import { confirmLink } from "../actions";

export function ConfirmForm({ token, type, label }: { token: string; type: string; label: string }) {
  const [state, action, pending] = useActionState(confirmLink, {} as FormState);
  return (
    <form action={action} className="form">
      {state.error ? (
        <div className="banner bad" role="alert">
          {state.error} <Link className="link" href="/login">На страницу входа</Link>
        </div>
      ) : null}
      <input type="hidden" name="token_hash" value={token} />
      <input type="hidden" name="type" value={type} />
      <button className="btn btn--primary btn--block" type="submit" disabled={pending || !token}>{pending ? "Проверяем…" : label}</button>
    </form>
  );
}
