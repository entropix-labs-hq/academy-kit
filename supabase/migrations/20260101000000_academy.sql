-- Академия: компании, профили, приглашения, видео модулей, прогресс, опыт, тесты, сертификаты,
-- формы Партнёров и учёт вопросов помощнику.
-- Права проверяет база. Прогресс, опыт, попытки тестов и сертификаты пишет только сервер (service_role)
-- после своих проверок: так их нельзя «накрутить» запросом к API с ключом из браузера.

create schema if not exists private;
grant usage on schema private to authenticated, anon, service_role;

create type public.user_role as enum ('learner', 'company_admin', 'staff');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  country text not null default '',
  -- Отметка «Партнёр»: команде открыт партнёрский блок курса и формы ошибок и идей.
  is_partner boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null default '',
  company_id uuid references public.companies (id) on delete set null,
  role public.user_role not null default 'learner',
  -- Направления основного курса (ключи из content/tracks.ts). Неизвестные ключи портал пропускает.
  tracks text[] not null default '{}' check (cardinality(tracks) <= 20),
  daily_goal int not null default 10 check (daily_goal in (5, 10, 15, 20)),
  onboarded_at timestamptz,
  active boolean not null default true,
  -- Задан ли пароль. Пока нет, после входа по ссылке портал сначала просит его задать. Ставит только сервер.
  password_set boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.profiles (company_id);

-- Приглашение: кем человек станет при первом входе. Направление можно подсказать заранее.
create table public.invites (
  email text primary key check (email = lower(email) and email like '%@%'),
  name text not null default '',
  company_id uuid references public.companies (id) on delete cascade,
  role public.user_role not null default 'learner',
  track text check (track ~ '^[a-z0-9_-]{1,32}$'),
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (role = 'staff' or company_id is not null)
);

-- Видео модуля: где лежит (YouTube или файл), таймкоды глав, субтитры VTT.
create table public.videos (
  module_key text primary key check (module_key ~ '^(m[0-9]+|b)$'),
  provider text not null check (provider in ('youtube', 'file')),
  src text not null check (src <> ''),
  chapters jsonb not null default '[]',
  duration numeric not null default 0,
  vtt text not null default '',
  burned_subs boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

create table public.chapter_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_key text not null,
  watched_at timestamptz not null default now(),
  primary key (user_id, chapter_key)
);

create table public.video_positions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  module_key text not null,
  position numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, module_key)
);

-- Дни занятий: для серии и цели на день (секунды просмотра в этот местный день, часовой пояс в academy.config.ts).
create table public.activity (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  seconds int not null default 0,
  primary key (user_id, day)
);

-- Опыт: одно событие на (вид, объект), повторно не начисляется.
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  ref text not null,
  xp int not null check (xp >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_key text not null check (quiz_key in ('main', 'partner')),
  answers jsonb not null,
  score int not null,
  total int not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index on public.quiz_attempts (user_id, quiz_key);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  kind text not null check (kind in ('main', 'partner')),
  user_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null,
  company_name text not null default '',
  track text,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, kind)
);

-- «Сообщить об ошибке» и «Предложить доработку» от команд Партнёров.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  company_id uuid references public.companies (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea')),
  fields jsonb not null,
  priority text check (priority in ('P1', 'P2', 'P3', 'P4')),
  status text not null default 'new' check (status in ('new', 'accepted', 'done', 'rejected')),
  created_at timestamptz not null default now()
);

-- Вопросы помощнику: свой разговор человек видит сам, токены и стоимость нужны для учёта расходов.
create table public.ai_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question text not null,
  answer text not null default '',
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  cost_usd numeric(10, 5) not null default 0,
  created_at timestamptz not null default now()
);
create index on public.ai_messages (user_id, created_at);

-- Кто я. security definer: функции читают профиль в обход RLS, чтобы политики не зацикливались.
create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active)
$$;
create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'staff' from public.profiles where id = auth.uid() and active), false)
$$;
create function private.my_company() returns uuid
language sql stable security definer set search_path = '' as $$
  select company_id from public.profiles where id = auth.uid() and active
$$;
create function private.is_company_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'company_admin' from public.profiles where id = auth.uid() and active), false)
$$;
-- Видит ли текущий пользователь данные этого человека: сам, администратор его компании, команда академии (staff).
create function private.can_see_user(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select uid = auth.uid()
    or private.is_staff()
    or (private.is_company_admin() and exists (
      select 1 from public.profiles p where p.id = uid and p.company_id = private.my_company()))
$$;
grant execute on all functions in schema private to authenticated, anon, service_role;

-- Профиль появляется при первом входе по приглашению. Без приглашения профиль неактивен.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare inv public.invites;
begin
  select * into inv from public.invites where email = lower(new.email);
  insert into public.profiles (id, email, name, company_id, role, tracks, active)
  values (new.id, lower(new.email), coalesce(inv.name, ''), inv.company_id, coalesce(inv.role, 'learner'),
          case when inv.track is not null then array[inv.track] else '{}'::text[] end, inv.email is not null);
  update public.invites set accepted_at = now() where email = lower(new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

-- Себе можно менять имя, направления, цель на день и отметку онбординга. Роль, компанию, доступ и отметку пароля меняет команда академии или сервер.
create function private.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then new.updated_at := now(); return new; end if;
  if new.id <> old.id or new.email <> old.email then
    raise exception 'Нельзя менять адрес почты профиля' using errcode = '42501';
  end if;
  if not private.is_staff() and (old.id <> auth.uid() or new.role <> old.role or new.active <> old.active
     or new.company_id is distinct from old.company_id or new.password_set <> old.password_set) then
    raise exception 'Недостаточно прав' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_profile before update on public.profiles
for each row execute function private.guard_profile();

-- Форма Партнёра: только от активного сотрудника компании-Партнёра; компания ставится сама.
create function private.guard_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  new.user_id := auth.uid();
  new.company_id := private.my_company();
  new.status := 'new';
  if not private.is_staff() and not exists (
    select 1 from public.companies c where c.id = new.company_id and c.is_partner) then
    raise exception 'Формы доступны командам Партнёров' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_feedback before insert on public.feedback
for each row execute function private.guard_feedback();

-- RLS
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.videos enable row level security;
alter table public.chapter_progress enable row level security;
alter table public.video_positions enable row level security;
alter table public.activity enable row level security;
alter table public.xp_events enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.certificates enable row level security;
alter table public.feedback enable row level security;
alter table public.ai_messages enable row level security;

create policy companies_read on public.companies for select to authenticated
  using (private.is_staff() or id = private.my_company());
create policy companies_write on public.companies for all to authenticated
  using (private.is_staff()) with check (private.is_staff());

create policy profiles_read on public.profiles for select to authenticated
  using (private.can_see_user(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or private.is_staff()) with check (id = auth.uid() or private.is_staff());

create policy invites_read on public.invites for select to authenticated
  using (private.is_staff() or (private.is_company_admin() and company_id = private.my_company()));
create policy invites_insert on public.invites for insert to authenticated
  with check (private.is_staff() or (private.is_company_admin() and company_id = private.my_company() and role = 'learner'));
create policy invites_delete on public.invites for delete to authenticated
  using (private.is_staff() or (private.is_company_admin() and company_id = private.my_company() and role = 'learner' and accepted_at is null));

create policy videos_read on public.videos for select to authenticated using (private.is_active());
create policy videos_write on public.videos for all to authenticated
  using (private.is_staff()) with check (private.is_staff());

create policy progress_read on public.chapter_progress for select to authenticated using (private.can_see_user(user_id));
create policy positions_read on public.video_positions for select to authenticated using (user_id = auth.uid());
create policy activity_read on public.activity for select to authenticated using (private.can_see_user(user_id));
create policy xp_read on public.xp_events for select to authenticated using (private.can_see_user(user_id));
create policy attempts_read on public.quiz_attempts for select to authenticated using (private.can_see_user(user_id));
create policy certificates_read on public.certificates for select to authenticated using (private.can_see_user(user_id));
create policy ai_read on public.ai_messages for select to authenticated using (user_id = auth.uid() or private.is_staff());

create policy feedback_read on public.feedback for select to authenticated
  using (private.can_see_user(user_id));
create policy feedback_insert on public.feedback for insert to authenticated with check (true);
create policy feedback_update on public.feedback for update to authenticated
  using (private.is_staff()) with check (private.is_staff());

-- Права. Новые таблицы сами никому не открыты: выдаём явно.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.companies, public.invites, public.videos to authenticated;
grant update (name, tracks, daily_goal, onboarded_at, role, company_id, active) on public.profiles to authenticated;
grant insert (kind, fields, priority) on public.feedback to authenticated;
grant update (status) on public.feedback to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Проверка подлинности сертификата по номеру: открыта без входа, отдаёт только то, что напечатано в PDF.
create function public.verify_certificate(cert_number text)
returns table (number text, kind text, full_name text, company_name text, issued_at timestamptz, valid boolean)
language sql stable security definer set search_path = '' as $$
  select c.number, c.kind, c.full_name, c.company_name, c.issued_at, c.revoked_at is null
  from public.certificates c where c.number = upper(trim(cert_number))
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated, service_role;

-- Номер сертификата: EX-MAIN-2026-0001 или EX-PARTNER-2026-0001, сквозная нумерация по виду и году.
-- Префикс (EX) задаётся в academy.config.ts и приходит от сервера.
create function public.next_certificate_number(cert_kind text, cert_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare y text := to_char(now() at time zone 'UTC', 'YYYY'); n int;
begin
  if cert_kind not in ('main', 'partner') or cert_prefix !~ '^[A-Z0-9]{1,8}$' then
    raise exception 'Неверный вид или префикс сертификата';
  end if;
  perform pg_advisory_xact_lock(hashtext('cert-' || cert_kind || y));
  select count(*) + 1 into n from public.certificates where kind = cert_kind and number like '%-' || y || '-%';
  return cert_prefix || '-' || upper(cert_kind) || '-' || y || '-' || lpad(n::text, 4, '0');
end $$;
revoke all on function public.next_certificate_number(text, text) from public;
grant execute on function public.next_certificate_number(text, text) to service_role;
