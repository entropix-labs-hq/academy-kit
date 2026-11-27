"use client";
// Короткое поощрение: «+10 опыта», «Новый бейдж». Любой компонент шлёт событие academy:toast.
import { useEffect, useState } from "react";
import { IconStar } from "./icons";

export type ToastMsg = { xp?: number; text: string };
export const toast = (m: ToastMsg) => window.dispatchEvent(new CustomEvent<ToastMsg>("academy:toast", { detail: m }));

export function Toasts() {
  const [msg, setMsg] = useState<(ToastMsg & { id: number }) | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const d = (e as CustomEvent<ToastMsg>).detail;
      setMsg({ ...d, id: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), 3300);
    };
    window.addEventListener("academy:toast", on);
    return () => { window.removeEventListener("academy:toast", on); clearTimeout(timer); };
  }, []);
  if (!msg) return null;
  return (
    <div className="toast" key={msg.id} role="status">
      <IconStar size={18} className="flame" />
      {msg.xp ? <b>+{msg.xp} опыта</b> : null}
      <span>{msg.text}</span>
    </div>
  );
}
