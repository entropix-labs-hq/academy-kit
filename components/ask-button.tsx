"use client";
import { ACADEMY } from "@/academy.config";
import { useAi } from "./ai-panel";
import { IconSpark } from "./icons";

export function AskButton({ chapter, label = `Спросить: ${ACADEMY.assistant}`, question }: { chapter?: string; label?: string; question?: string }) {
  const ai = useAi();
  return (
    <button type="button" className="btn btn--secondary" onClick={() => ai.open({ chapter, question })}>
      <IconSpark size={18} /> {label}
    </button>
  );
}
