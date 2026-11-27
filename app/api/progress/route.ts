// Пульс плеера: позиция, секунды просмотра, досмотренные главы. Кто смотрит, берётся из сессии.
import { getMe } from "@/lib/data";
import { recordProgress } from "@/lib/progress";

export async function POST(req: Request) {
  const me = await getMe();
  if (!me?.active) return Response.json({ error: "Войдите в академию." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { module?: string; position?: number; seconds?: number; chapters?: string[] };
  if (typeof b.module !== "string") return Response.json({ error: "Нет модуля" }, { status: 400 });
  const chapters = Array.isArray(b.chapters) ? b.chapters.filter((c) => typeof c === "string").slice(0, 20) : [];
  const gain = await recordProgress(me.id, b.module, Number(b.position) || 0, Number(b.seconds) || 0, chapters);
  return Response.json(gain);
}
