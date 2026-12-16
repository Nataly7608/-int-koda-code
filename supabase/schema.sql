-- Схема таблицы leads для Supabase (ТЗ 6.3).
-- Выполнить целиком в Supabase Dashboard → SQL Editor → New query → Run.
-- Данные пишет serverless-функция /api/lead через Supabase REST API
-- с публичным ключом (publishable/anon). Service role не используется.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  consent boolean not null default true,
  platform text,
  style text
);

-- Индекс для сортировки по времени сбора
create index if not exists leads_created_at_idx on public.leads (created_at desc);

-- Включаем RLS: без политики anon-ключ не может ни читать, ни писать
alter table public.leads enable row level security;

-- Политика: анонимная (ключ publishable) — только ВСТАВКА.
-- SELECT/UPDATE/DELETE для anon не разрешаем: лиды читаются только из Dashboard.
drop policy if exists "leads_anon_insert" on public.leads;
create policy "leads_anon_insert"
  on public.leads
  for insert
  to anon
  with check (
    consent = true
    and char_length(btrim(name)) between 1 and 100
    and char_length(btrim(phone)) between 10 and 20
    and (platform is null or platform in ('wb', 'ozon'))
    and (style is null or style in ('natural', 'simple', 'warm', 'business'))
  );

-- Явные права для роли anon: только вставка в leads
grant usage on schema public to anon;
grant insert on table public.leads to anon;
revoke select, update, delete on table public.leads from anon;

comment on table public.leads is 'Лиды «Текст по-человечески»: имя, телефон, согласие, стиль, площадка';
