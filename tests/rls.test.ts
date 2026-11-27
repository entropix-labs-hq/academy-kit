// Тесты прав: кто что видит и меняет. Проверяет база (RLS и триггеры), а не интерфейс.
import { beforeAll, describe, expect, it } from "vitest";
import { as, asService, freshDb, type Db } from "./db";

const U = {
  staff: "00000000-0000-0000-0000-000000000001",
  adminA: "00000000-0000-0000-0000-000000000002", // администратор компании A (Партнёр)
  learnerA: "00000000-0000-0000-0000-000000000003",
  learnerB: "00000000-0000-0000-0000-000000000004", // компания B, обычный клиент
  stranger: "00000000-0000-0000-0000-000000000005", // вошёл без приглашения
};
const C = { a: "10000000-0000-0000-0000-00000000000a", b: "10000000-0000-0000-0000-00000000000b" };

let db: Db;
const rows = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, unknown>>(sql, p)).rows;
const sees = (user: string | null, sql: string, p: unknown[] = []) => as(db, user, () => rows(sql, p));
async function fails(user: string | null, sql: string, p: unknown[] = []) {
  return as(db, user, async () => {
    try { await db.query(sql, p); return false; } catch { return true; }
  });
}
const affected = (user: string | null, sql: string, p: unknown[] = []) => as(db, user, async () => (await db.query(sql, p)).affectedRows ?? 0);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into public.companies (id, name, is_partner) values ('${C.a}', 'Партнёр А', true), ('${C.b}', 'Клиент Б', false);
    insert into public.invites (email, name, company_id, role, track) values
      ('staff@academy.test', 'Команда', null, 'staff', null),
      ('admin@a.test', 'Админ А', '${C.a}', 'company_admin', 'admin'),
      ('learner@a.test', 'Сотрудник А', '${C.a}', 'learner', 'agent'),
      ('learner@b.test', 'Руководитель Б', '${C.b}', 'learner', 'head');
    insert into auth.users (id, email) values
      ('${U.staff}', 'staff@academy.test'), ('${U.adminA}', 'Admin@a.test'), ('${U.learnerA}', 'learner@a.test'),
      ('${U.learnerB}', 'learner@b.test'), ('${U.stranger}', 'stranger@x.test');
  `);
  await asService(db, null, async () => {
    await db.exec(`
      insert into public.chapter_progress (user_id, chapter_key) values ('${U.learnerA}', 'm1.1'), ('${U.learnerB}', 'm1.1');
      insert into public.quiz_attempts (user_id, quiz_key, answers, score, total, passed) values
        ('${U.learnerA}', 'main', '{}', 5, 5, true), ('${U.learnerB}', 'main', '{}', 2, 5, false);
      insert into public.certificates (number, kind, user_id, full_name, company_name) values
        ('EX-MAIN-2026-0001', 'main', '${U.learnerA}', 'Сотрудник А', 'Партнёр А');
    `);
  });
});

describe("профиль из приглашения", () => {
  it("приглашённый получает компанию, роль и трек; почта сравнивается без регистра", async () => {
    const [p] = await rows(`select role, company_id, tracks, active, password_set from public.profiles where id = $1`, [U.adminA]);
    expect(p).toMatchObject({ role: "company_admin", company_id: C.a, tracks: ["admin"], active: true, password_set: false });
  });
  it("можно выбрать несколько направлений, но только из списка", async () => {
    expect(await affected(U.learnerA, `update public.profiles set tracks = '{agent,head}' where id = $1`, [U.learnerA])).toBe(1);
  });
  it("без приглашения профиль неактивен и ничего не видит", async () => {
    const [p] = await rows(`select active from public.profiles where id = $1`, [U.stranger]);
    expect(p.active).toBe(false);
    expect(await sees(U.stranger, "select * from public.videos")).toHaveLength(0);
    expect(await sees(U.stranger, "select * from public.companies")).toHaveLength(0);
  });
});

describe("изоляция компаний", () => {
  it("ученик видит только себя", async () => {
    const ids = (await sees(U.learnerA, "select id from public.profiles")).map((r) => r.id);
    expect(ids).toEqual([U.learnerA]);
    expect(await sees(U.learnerA, "select * from public.chapter_progress")).toHaveLength(1);
  });
  it("администратор компании видит своих, но не чужую компанию", async () => {
    const ids = (await sees(U.adminA, "select id from public.profiles order by id")).map((r) => r.id);
    expect(ids).toEqual([U.adminA, U.learnerA]);
    const att = await sees(U.adminA, "select user_id, passed from public.quiz_attempts");
    expect(att).toEqual([{ user_id: U.learnerA, passed: true }]);
    expect(await sees(U.adminA, "select * from public.companies")).toHaveLength(1);
    expect(await sees(U.adminA, "select * from public.certificates")).toHaveLength(1);
  });
  it("команда академии видит всех", async () => {
    expect(await sees(U.staff, "select id from public.profiles")).toHaveLength(5);
    expect(await sees(U.staff, "select * from public.quiz_attempts")).toHaveLength(2);
  });
});

describe("прогресс и сертификаты пишет только сервер", () => {
  it("ученик не может отметить главу, начислить опыт или выдать себе сертификат", async () => {
    expect(await fails(U.learnerB, `insert into public.chapter_progress (user_id, chapter_key) values ($1, 'm1.2')`, [U.learnerB])).toBe(true);
    expect(await fails(U.learnerB, `insert into public.xp_events (user_id, kind, ref, xp) values ($1, 'quiz', 'main', 1000)`, [U.learnerB])).toBe(true);
    expect(await fails(U.learnerB, `insert into public.quiz_attempts (user_id, quiz_key, answers, score, total, passed) values ($1, 'main', '{}', 5, 5, true)`, [U.learnerB])).toBe(true);
    expect(await fails(U.learnerB, `insert into public.certificates (number, kind, user_id, full_name) values ('X', 'main', $1, 'Я')`, [U.learnerB])).toBe(true);
    expect(await fails(U.learnerA, `update public.certificates set full_name = 'Другое имя'`)).toBe(true);
  });
  it("номер сертификата идёт по порядку и выдаётся только сервером", async () => {
    const [n] = await asService(db, null, () => rows("select public.next_certificate_number('main', 'EX') as n"));
    expect(n.n).toMatch(/^EX-MAIN-\d{4}-0002$/);
    const bad = await asService(db, null, async () => {
      try { await db.query("select public.next_certificate_number('main', 'x y')"); return false; } catch { return true; }
    });
    expect(bad).toBe(true);
    expect(await fails(U.learnerA, "select public.next_certificate_number('main', 'EX')")).toBe(true);
  });
  it("подлинность сертификата проверяется без входа, отдаются только напечатанные поля", async () => {
    const r = await sees(null, "select * from public.verify_certificate(' ex-main-2026-0001 ')");
    expect(r).toHaveLength(1);
    expect(Object.keys(r[0]).sort()).toEqual(["company_name", "full_name", "issued_at", "kind", "number", "valid"]);
    expect(r[0].valid).toBe(true);
    expect(await sees(null, "select * from public.verify_certificate('EX-MAIN-2026-9999')")).toHaveLength(0);
    expect(await fails(null, "select * from public.certificates")).toBe(true);
  });
});

describe("профиль", () => {
  it("себе можно сменить имя и направления, но не роль и не компанию", async () => {
    expect(await affected(U.learnerB, `update public.profiles set name = 'Айгерим', tracks = '{admin}' where id = $1`, [U.learnerB])).toBe(1);
    expect(await fails(U.learnerB, `update public.profiles set role = 'staff' where id = $1`, [U.learnerB])).toBe(true);
    expect(await fails(U.learnerB, `update public.profiles set company_id = $2 where id = $1`, [U.learnerB, C.a])).toBe(true);
    expect(await affected(U.learnerB, `update public.profiles set name = 'Чужое' where id = $1`, [U.learnerA])).toBe(0);
  });
  it("отметку «пароль задан» ставит только сервер", async () => {
    expect(await fails(U.learnerB, `update public.profiles set password_set = true where id = $1`, [U.learnerB])).toBe(true);
  });
  it("администратор компании не может менять своих сотрудников", async () => {
    expect(await affected(U.adminA, `update public.profiles set name = 'X' where id = $1`, [U.learnerA])).toBe(0);
  });
});

describe("приглашения", () => {
  it("администратор компании приглашает только учеников в свою компанию", async () => {
    expect(await affected(U.adminA, `insert into public.invites (email, company_id, role) values ('new@a.test', $1, 'learner')`, [C.a])).toBe(1);
    expect(await fails(U.adminA, `insert into public.invites (email, company_id, role) values ('boss@a.test', $1, 'company_admin')`, [C.a])).toBe(true);
    expect(await fails(U.adminA, `insert into public.invites (email, company_id, role) values ('spy@b.test', $1, 'learner')`, [C.b])).toBe(true);
    const seen = (await sees(U.adminA, "select email from public.invites order by email")).map((r) => r.email);
    expect(seen).toEqual(["admin@a.test", "learner@a.test", "new@a.test"]);
  });
  it("ученик не приглашает", async () => {
    expect(await fails(U.learnerA, `insert into public.invites (email, company_id, role) values ('x@a.test', $1, 'learner')`, [C.a])).toBe(true);
  });
  it("команда академии заводит компании и приглашает кого угодно", async () => {
    expect(await affected(U.staff, `insert into public.companies (name) values ('Новый клиент')`)).toBe(1);
    expect(await affected(U.staff, `insert into public.invites (email, company_id, role) values ('boss@b.test', $1, 'company_admin')`, [C.b])).toBe(1);
    expect(await fails(U.adminA, `insert into public.companies (name) values ('Своя')`)).toBe(true);
  });
});

describe("видео и формы Партнёров", () => {
  it("видео модулей правит только команда академии", async () => {
    expect(await affected(U.staff, `insert into public.videos (module_key, provider, src) values ('m1', 'youtube', 'abc')`)).toBe(1);
    expect(await sees(U.learnerB, "select module_key from public.videos")).toHaveLength(1);
    expect(await fails(U.adminA, `update public.videos set src = 'evil' where module_key = 'm1'`)).toBe(false);
    expect((await rows("select src from public.videos"))[0].src).toBe("abc");
  });
  it("форму отправляет только команда Партнёра; компания и автор ставятся сами", async () => {
    expect(await affected(U.learnerA, `insert into public.feedback (kind, fields, priority) values ('bug', '{"where":"Начисления"}', 'P3')`)).toBe(1);
    const [f] = await rows("select user_id, company_id, status from public.feedback");
    expect(f).toEqual({ user_id: U.learnerA, company_id: C.a, status: "new" });
    expect(await fails(U.learnerB, `insert into public.feedback (kind, fields) values ('idea', '{}')`)).toBe(true);
    expect(await fails(U.learnerA, `insert into public.feedback (kind, fields, status) values ('idea', '{}', 'done')`)).toBe(true);
  });
  it("форму видят автор, администратор его компании и команда академии; статус меняет команда академии", async () => {
    expect(await sees(U.adminA, "select * from public.feedback")).toHaveLength(1);
    expect(await sees(U.learnerB, "select * from public.feedback")).toHaveLength(0);
    expect(await affected(U.learnerA, "update public.feedback set status = 'done'")).toBe(0);
    expect(await affected(U.staff, "update public.feedback set status = 'accepted'")).toBe(1);
  });
});
