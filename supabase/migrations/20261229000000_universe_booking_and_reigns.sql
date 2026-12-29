-- 1. Shows: track completion status and allow multiple shows on the same day per user.
alter table public.shows
  add column if not exists is_completed boolean not null default false;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'shows'
      and con.contype = 'u'
      and (
        select array_agg(att.attname::text order by att.attname::text)
        from unnest(con.conkey) as colnum
        join pg_attribute att
          on att.attrelid = con.conrelid
         and att.attnum = colnum
      ) in (array['date'], array['date', 'user_id'])
  loop
    execute format('alter table public.shows drop constraint if exists %I', constraint_name);
  end loop;
end $$;

create index if not exists shows_user_id_date_idx
  on public.shows(user_id, date);

-- 2. Matches: store per-team managers and match winners.
alter table public.matches
  add column if not exists managers jsonb not null default '{}'::jsonb;

alter table public.matches
  add column if not exists winner_team text;

alter table public.matches
  add column if not exists winner_ids jsonb not null default '[]'::jsonb;

-- 3. Championship reigns history isolated per user (Universe 28-day calendar dates).
create table if not exists public.championship_reigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  championship_id text not null,
  champion_id text,
  tag_champion_id text,
  champion_name text not null,
  champion_type text not null default 'singles',
  won_date text not null check (won_date ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-8])$'),
  lost_date text check (lost_date is null or lost_date ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-8])$'),
  created_at timestamptz not null default now()
);

create index if not exists championship_reigns_user_championship_idx
  on public.championship_reigns(user_id, championship_id, won_date desc);

alter table public.championship_reigns enable row level security;

drop policy if exists "Users can view their own championship reigns" on public.championship_reigns;
create policy "Users can view their own championship reigns"
  on public.championship_reigns
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can insert their own championship reigns" on public.championship_reigns;
create policy "Users can insert their own championship reigns"
  on public.championship_reigns
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own championship reigns" on public.championship_reigns;
create policy "Users can update their own championship reigns"
  on public.championship_reigns
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own championship reigns" on public.championship_reigns;
create policy "Users can delete their own championship reigns"
  on public.championship_reigns
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
