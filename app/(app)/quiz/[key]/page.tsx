import { notFound, redirect } from "next/navigation";
import { chapterMap } from "@/lib/content";
import { getState, isPartner, requireMe } from "@/lib/data";
import { QUIZZES, publicQuiz } from "@/lib/quiz";
import { QuizRunner } from "./runner";

export const metadata = { title: "Тест" };

export default async function QuizPage({ params }: PageProps<"/quiz/[key]">) {
  const { key } = await params;
  const q = QUIZZES[key as "main" | "partner"];
  if (!q) notFound();
  const me = await requireMe();
  if (q.key === "partner" && !isPartner(me)) redirect("/course");
  const s = await getState(me);
  const last = s.attempts.find((a) => a.quiz_key === q.key);
  const ready = q.key === "main" ? s.certMain : s.certPartner;
  return <QuizRunner quiz={publicQuiz(q)} chapters={chapterMap()} passedBefore={s.passed.has(q.key)} last={last ? { score: last.score, total: last.total } : null} left={ready?.left.length ?? 0} />;
}
