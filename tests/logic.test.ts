// Логика академии. Тесты не привязаны к демо-курсу: после замены курса своим они проверяют уже его.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { ACADEMY } from "@/academy.config";
import { BLOCK1_TRACKS, CHAPTER, HAS_PARTNER_BLOCK, MODULE, MODULES, TRACKS, trackChapters, tracksChapters, type TrackKey } from "@/lib/content";
import { LEVELS, badges, certReady, dayStartIso, level, localDay, streak } from "@/lib/xp";
import { QUIZZES, grade } from "@/lib/quiz";
import { fmtTime, parseChapters, parseLinks } from "@/lib/video";

describe("содержание", () => {
  it("есть модуль 1, у каждой главы памятка и текст ролика", () => {
    expect(MODULE.m1?.chapters.length).toBeGreaterThan(0);
    for (const m of MODULES) for (const c of m.chapters) {
      expect(c.memo.length, c.key).toBeGreaterThan(0);
      expect(c.voice, c.key).toBeTruthy();
    }
  });
  it("направления ссылаются на существующие главы, модуль 1 входит в каждое", () => {
    expect(BLOCK1_TRACKS.length).toBeGreaterThan(0);
    for (const k of Object.keys(TRACKS) as TrackKey[]) {
      for (const ch of trackChapters(k)) expect(CHAPTER[ch], `${k}: ${ch}`).toBeTruthy();
      for (const m of TRACKS[k].modules) expect(MODULE[m], `${k}: модуль ${m}`).toBeTruthy();
      for (const ch of TRACKS[k].extra) expect(CHAPTER[ch], `${k}: глава ${ch}`).toBeTruthy();
      if (TRACKS[k].block === 1) expect(trackChapters(k)).toContain(MODULE.m1.chapters[0].key);
      expect(k, "ключ направления").toMatch(/^[a-z0-9_-]{1,32}$/);
    }
  });
  it("партнёрский блок: модуль «b» и направление partner согласованы", () => {
    expect(trackChapters("partner").length > 0).toBe(HAS_PARTNER_BLOCK);
  });
});

describe("тесты", () => {
  for (const q of Object.values(QUIZZES)) {
    it(`«${q.title}»: вопросы ведут к существующим главам, ответы и порог заданы верно`, () => {
      if (q.key === "partner" && !HAS_PARTNER_BLOCK) return;
      expect(q.questions.length).toBeGreaterThan(0);
      expect(q.pass).toBeGreaterThan(0);
      expect(q.pass).toBeLessThanOrEqual(q.questions.length);
      expect(new Set(q.questions.map((x) => x.id)).size).toBe(q.questions.length);
      for (const x of q.questions) {
        expect(x.correct, x.id).toBeGreaterThanOrEqual(0);
        expect(x.correct, x.id).toBeLessThan(x.options.length);
        for (const c of x.chapters) expect(CHAPTER[c], `${x.id}: ${c}`).toBeTruthy();
      }
    });
  }
  it("все верные ответы дают зачёт, ошибки ведут к главам", () => {
    const q = QUIZZES.main;
    const right = Object.fromEntries(q.questions.map((x) => [x.id, x.correct]));
    expect(grade(q, right)).toMatchObject({ score: q.questions.length, passed: true, review: [] });
    const wrong = Object.fromEntries(q.questions.map((x) => [x.id, -1]));
    const r = grade(q, wrong);
    expect(r).toMatchObject({ score: 0, passed: false });
    expect(r.review).toEqual([...new Set(q.questions.flatMap((x) => x.chapters))]);
  });
});

describe("опыт, серия, бейджи", () => {
  it("уровни идут по возрастанию и начинаются с нуля", () => {
    expect(LEVELS[0].from).toBe(0);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].from).toBeGreaterThan(LEVELS[i - 1].from);
    expect(level(0)).toMatchObject({ n: 1 });
    expect(level(1e9)).toMatchObject({ n: LEVELS.length, next: null, pct: 100 });
  });
  it("серия считается до сегодня или вчера", () => {
    expect(streak(["2026-11-25", "2026-11-26", "2026-11-27"], "2026-11-27")).toMatchObject({ current: 3, today: true });
    expect(streak(["2026-11-25", "2026-11-26"], "2026-11-27")).toMatchObject({ current: 2, today: false });
    expect(streak(["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-25"], "2026-11-27")).toMatchObject({ current: 0, best: 3 });
  });
  it("местный день и его начало в часовом поясе академии", () => {
    expect(localDay(new Date("2026-11-27T12:00:00Z"))).toMatch(/^2026-11-2[78]$/);
    const start = Date.parse(dayStartIso("2026-11-27"));
    expect(localDay(new Date(start))).toBe("2026-11-27");
    expect(localDay(new Date(start - 1000))).toBe("2026-11-26");
  });
  it("сертификат: главы направлений и сданный тест", () => {
    const t = BLOCK1_TRACKS[0];
    const all = new Set(trackChapters(t));
    expect(certReady("main", [t], all, new Set()).ready).toBe(false);
    expect(certReady("main", [t], all, new Set(["main"])).ready).toBe(true);
    expect(certReady("main", [t], new Set([MODULE.m1.chapters[0].key]), new Set(["main"])).left.length).toBe(trackChapters(t).length - 1);
    // Несколько направлений: главы всех, модуль 1 один раз.
    const both = tracksChapters([...BLOCK1_TRACKS]);
    expect(both.filter((k) => k === MODULE.m1.chapters[0].key)).toHaveLength(1);
  });
  it("бейджи партнёрского блока только у Партнёров", () => {
    const f = { watched: new Set<string>(), passed: new Set<string>(), bestStreak: 7, asked: true, certs: new Set<string>() };
    expect(badges({ ...f, partner: false }).some((b) => b.key.endsWith("partner") || b.key === "module:b")).toBe(false);
    const p = badges({ ...f, partner: true });
    expect(p.find((b) => b.key === "streak:7")?.earned).toBe(true);
    expect(p.find((b) => b.key === "streak:30")?.earned).toBe(false);
  });
});

describe("видео и ссылки помощника", () => {
  it("таймкоды глав из chapters.txt", () => {
    const chapters = MODULE.m1.chapters.slice(0, 2);
    const txt = ["0:00 Начало", ...chapters.map((c, i) => `${fmtTime(5 + i * 41)} ${c.n}. ${c.title}`), "7:38 Что дальше"].join("\n");
    expect(parseChapters(MODULE.m1.chapters, txt)).toEqual(chapters.map((c, i) => ({ key: c.key, start: 5 + i * 41 })));
  });
  it("ссылки в ответе помощника разбираются в главы с таймкодом", () => {
    const parts = parseLinks("Смотрите [[m1.2]] и [[m1.3@2:10]], потом [[page:/quiz/main]].");
    expect(parts.filter((p) => typeof p !== "string")).toEqual([
      { kind: "chapter", key: "m1.2", at: null },
      { kind: "chapter", key: "m1.3", at: 130 },
      { kind: "page", path: "/quiz/main" },
    ]);
  });
});

describe("тексты интерфейса", () => {
  it("без длинного тире", () => {
    const root = join(__dirname, "..");
    const bad: string[] = [];
    const check = (p: string) => { if (readFileSync(p, "utf8").includes("—")) bad.push(p); };
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) { walk(p); continue; }
        if (/\.(tsx?|json|css|md)$/.test(f)) check(p);
      }
    };
    for (const d of ["app", "components", "lib", "content"]) walk(join(root, d));
    check(join(root, "academy.config.ts"));
    expect(bad).toEqual([]);
  });
});

describe("база знаний помощника", () => {
  it("в ней все главы с ключами для ссылок, таймкоды снятых глав и правило имени", async () => {
    const { knowledgeBase, userContext } = await import("@/lib/ai");
    const [c1, c2] = MODULE.m1.chapters;
    const kb = knowledgeBase({ m1: { module_key: "m1", provider: "file", src: "/v.mp4", chapters: [{ key: c1.key, start: 5 }, { key: c2.key, start: 46 }], duration: 100, vtt: "", burned_subs: true } });
    for (const m of MODULES) for (const c of m.chapters) expect(kb).toContain(`[${c.key}]`);
    expect(kb).toContain("(таймкод 0:05–0:46)");
    expect(kb).toContain(`Ты называешься только «${ACADEMY.assistant}»`);
    expect(kb).not.toMatch(/Claude|Anthropic/);
    const ctx = userContext({ name: "Айгерим", tracks: [BLOCK1_TRACKS[0]], partner: false, watched: new Set([c1.key]), page: "/m/m1", chapter: c2.key });
    expect(ctx).toContain(`Следующая: [${c2.key}]`);
  });
});
