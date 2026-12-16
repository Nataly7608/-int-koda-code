-- Исправление записи лидов: колонки уже английские (name, phone, consent, platform, style),
-- переименование НЕ требуется. Не хватает только права INSERT для роли anon
-- (publishable-ключ) и политики RLS.
-- Выполнить в Supabase Dashboard → SQL Editor → New query → Run.

grant usage on schema public to anon;
grant insert on table public.leads to anon;
revoke select, update, delete on table public.leads from anon;

alter table public.leads enable row level security;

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
