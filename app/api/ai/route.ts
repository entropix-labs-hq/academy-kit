// Помощник: вопрос → потоковый ответ строками JSON. Каждый вызов модели пишется в ai_messages с токенами и стоимостью.
import { ACADEMY } from "@/academy.config";
import Anthropic from "@anthropic-ai/sdk";
import { MODEL, costUsd, knowledgeBase, userContext } from "@/lib/ai";
import { getMe, getState, isPartner } from "@/lib/data";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { award } from "@/lib/progress";
import { XP, dayStartIso } from "@/lib/xp";

export const maxDuration = 60;

type Turn = { role: "user" | "assistant"; text: string };

export async function POST(req: Request) {
  const me = await getMe();
  if (!me?.active) return Response.json({ error: "Войдите в академию." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { question?: string; history?: Turn[]; page?: string; chapter?: string };
  const question = String(body.question ?? "").trim().slice(0, 1500);
  if (!question) return Response.json({ error: "Напишите вопрос." }, { status: 400 });
  if (!env.anthropicKey()) return Response.json({ error: `${ACADEMY.assistant} сейчас недоступен. Загляните позже.` }, { status: 503 });

  const admin = supabaseAdmin();
  const since = dayStartIso();
  const { count } = await admin.from("ai_messages").select("id", { count: "exact", head: true }).eq("user_id", me.id).gte("created_at", since);
  if ((count ?? 0) >= env.aiDailyLimit()) return Response.json({ error: `На сегодня вопросы закончились. Завтра ${ACADEMY.assistant} снова ответит.` }, { status: 429 });

  const state = await getState(me);
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.text === "string" && t.text.trim())
    .slice(-8)
    .map((t) => ({ role: t.role, content: t.text.slice(0, 4000) }));
  while (history.length && history[0].role !== "user") history.shift();
  const messages: Anthropic.Beta.BetaMessageParam[] = [...history, { role: "user", content: question }];

  const client = new Anthropic({ apiKey: env.anthropicKey() });
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: object) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      let answer = "";
      try {
        const s = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 2000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low" },
          system: [
            { type: "text", text: knowledgeBase(state.videos), cache_control: { type: "ephemeral", ttl: "1h" } },
            { type: "text", text: userContext({ name: me.name, tracks: me.tracks, partner: isPartner(me), watched: state.watched, page: body.page, chapter: body.chapter }) },
          ],
          messages,
        });
        for await (const ev of s) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            const text = ev.delta.text.replace(/\u2014/g, "\u2013");
            answer += text;
            send({ t: "delta", text });
          }
        }
        const msg = await s.finalMessage();
        if (msg.stop_reason === "refusal" && !answer) {
          answer = `На этот вопрос я не отвечу. Спросите про работу в ${ACADEMY.productIn} или про обучение.`;
          send({ t: "delta", text: answer });
        }
        await admin.from("ai_messages").insert({
          user_id: me.id,
          question,
          answer,
          model: msg.model,
          input_tokens: msg.usage.input_tokens ?? 0,
          output_tokens: msg.usage.output_tokens ?? 0,
          cache_read_tokens: msg.usage.cache_read_input_tokens ?? 0,
          cache_write_tokens: msg.usage.cache_creation_input_tokens ?? 0,
          cost_usd: costUsd(msg.usage),
        });
        const first = await award(admin, me.id, "ai", "first", XP.firstQuestion);
        send({ t: "done", badge: first ? "ai:first" : null, xp: first ? XP.firstQuestion : 0 });
      } catch (e) {
        const status = e instanceof Anthropic.APIError ? e.status : 0;
        console.warn(`Помощник: ошибка ${status || "сети"}`);
        send({ t: "error", text: status === 429 ? `${ACADEMY.assistant} сейчас занят. Попробуйте через минуту.` : status === 401 || status === 403 ? `${ACADEMY.assistant} сейчас недоступен. Загляните позже.` : "Не получилось ответить. Попробуйте ещё раз." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
