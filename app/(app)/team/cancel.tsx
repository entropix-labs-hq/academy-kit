"use client";
import { useTransition } from "react";
import { cancelInvite } from "@/app/actions";

export function CancelInvite({ email }: { email: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => start(() => cancelInvite(email))}>
      {pending ? "Отменяем…" : "Отменить"}
    </button>
  );
}
