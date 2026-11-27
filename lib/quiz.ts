import "server-only";
// Тесты: основной курс и партнёрский блок. Вопросы лежат в content/quiz.ts.
import { MAIN_QUIZ, PARTNER_QUIZ } from "@/content/quiz";

export type QuizKey = "main" | "partner";
export type Question = { id: string; text: string; options: string[]; correct: number; chapters: string[] };
export type Quiz = { key: QuizKey; title: string; pass: number; questions: Question[] };

export const QUIZZES: Record<QuizKey, Quiz> = {
  main: { key: "main", ...MAIN_QUIZ },
  partner: { key: "partner", ...PARTNER_QUIZ },
};

export type PublicQuiz = { key: QuizKey; title: string; pass: number; questions: { id: string; text: string; options: string[] }[] };

export function publicQuiz(q: Quiz): PublicQuiz {
  return { key: q.key, title: q.title, pass: q.pass, questions: q.questions.map(({ id, text, options }) => ({ id, text, options })) };
}

/** Проверка ответов. answers: индекс выбранного варианта по id вопроса. */
export function grade(q: Quiz, answers: Record<string, number>) {
  const wrong = q.questions.filter((x) => answers[x.id] !== x.correct);
  const score = q.questions.length - wrong.length;
  return { score, total: q.questions.length, passed: score >= q.pass, review: [...new Set(wrong.flatMap((x) => x.chapters))], wrong: wrong.map((x) => x.id) };
}
