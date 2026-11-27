"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { issueCertificate } from "@/app/actions";
import { IconAward } from "@/components/icons";
import { toast } from "@/components/toast";

export function IssueButton({ kind, name }: { kind: "main" | "partner"; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack">
      <p className="muted small">Сертификат выпишется на имя <b>{name || "не указано"}</b>. Если нужно исправить, сделайте это в <Link className="link" href="/profile">профиле</Link> до выдачи.</p>
      <div className="row">
        <button
          type="button"
          className="btn btn--primary"
          disabled={pending || !name.trim()}
          onClick={() =>
            start(async () => {
              const r = await issueCertificate(kind);
              if (r.error) setError(r.error);
              else toast({ xp: 100, text: "Сертификат выдан" });
            })
          }
        >
          <IconAward size={18} /> {pending ? "Выпускаем…" : "Получить сертификат"}
        </button>
      </div>
      {error ? <p className="field__error" role="alert">{error}</p> : null}
    </div>
  );
}
