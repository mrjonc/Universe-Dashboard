alter table public.events
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists events_user_id_idx
  on public.events(user_id);

alter table public.events enable row level security;

drop policy if exists "Events visible to authenticated owners" on public.events;
create policy "Events visible to authenticated owners"
  on public.events
  as restrictive
  for select
  to public
  using (user_id is null or user_id = (select auth.uid()));

drop policy if exists "Events readable by authenticated owners" on public.events;
create policy "Events readable by authenticated owners"
  on public.events
  for select
  to authenticated
  using (user_id is null or user_id = (select auth.uid()));

drop policy if exists "Events inserts restricted to owner" on public.events;
create policy "Events inserts restricted to owner"
  on public.events
  as restrictive
  for insert
  to public
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can create their own events" on public.events;
create policy "Users can create their own events"
  on public.events
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Events updates restricted to owner" on public.events;
create policy "Events updates restricted to owner"
  on public.events
  as restrictive
  for update
  to public
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own events" on public.events;
create policy "Users can update their own events"
  on public.events
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Events deletes restricted to owner" on public.events;
create policy "Events deletes restricted to owner"
  on public.events
  as restrictive
  for delete
  to public
  using (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own events" on public.events;
create policy "Users can delete their own events"
  on public.events
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
