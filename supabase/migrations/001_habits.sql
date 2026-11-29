-- 001: The Daily Habits database: habits, daily check-offs, and app invites.
-- Applied to the live database through the Supabase connector.
-- Everyone who signs in sees ONLY their own habits; the rules below enforce that.

-- ---------- Habits ----------
-- One row per habit. "active = false" means it was removed from tracking and
-- now shows in the History list (it can be turned back on).
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  times_per_day integer not null default 1 check (times_per_day between 1 and 24),
  active boolean not null default true,
  -- The day the habit started counting (the person's own calendar day).
  start_day date not null default current_date,
  created_at timestamptz not null default now(),
  deactivated_at timestamptz
);

create index if not exists habits_user_id_idx on public.habits (user_id);

-- ---------- Check-offs ----------
-- One row per habit per day: how many times it was done that day.
-- Example: medicine 4 times a day -> "count" goes 1, 2, 3, 4.
create table if not exists public.habit_checks (
  habit_id uuid not null references public.habits (id) on delete cascade,
  day date not null,
  count integer not null default 1 check (count between 0 and 24),
  updated_at timestamptz not null default now(),
  primary key (habit_id, day)
);

-- ---------- Invites ----------
-- A record of who invited whom to try the app. The email function only sends
-- for invites recorded here by the signed-in person.
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  invited_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  created_at timestamptz not null default now()
);

create index if not exists invites_invited_by_idx on public.invites (invited_by);

-- ---------- Privacy rules (Row Level Security) ----------
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;
alter table public.invites enable row level security;

-- Habits: you can only see and change your own.
drop policy if exists "own habits: view" on public.habits;
create policy "own habits: view" on public.habits
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own habits: add" on public.habits;
create policy "own habits: add" on public.habits
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own habits: change" on public.habits;
create policy "own habits: change" on public.habits
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "own habits: delete" on public.habits;
create policy "own habits: delete" on public.habits
  for delete to authenticated using (user_id = (select auth.uid()));

-- Check-offs: only for habits that belong to you.
drop policy if exists "own checks: view" on public.habit_checks;
create policy "own checks: view" on public.habit_checks
  for select to authenticated
  using (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())));
drop policy if exists "own checks: add" on public.habit_checks;
create policy "own checks: add" on public.habit_checks
  for insert to authenticated
  with check (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())));
drop policy if exists "own checks: change" on public.habit_checks;
create policy "own checks: change" on public.habit_checks
  for update to authenticated
  using (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())))
  with check (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())));
drop policy if exists "own checks: delete" on public.habit_checks;
create policy "own checks: delete" on public.habit_checks
  for delete to authenticated
  using (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())));

-- Invites: you can record and see only the invites you sent.
drop policy if exists "own invites: view" on public.invites;
create policy "own invites: view" on public.invites
  for select to authenticated using (invited_by = (select auth.uid()));
drop policy if exists "own invites: add" on public.invites;
create policy "own invites: add" on public.invites
  for insert to authenticated with check (invited_by = (select auth.uid()));

-- ---------- Who may use the tables at all ----------
-- Signed-in people only (the rules above then limit them to their own rows).
revoke all on public.habits, public.habit_checks, public.invites from anon;
grant select, insert, update, delete on public.habits, public.habit_checks to authenticated;
grant select, insert on public.invites to authenticated;

notify pgrst, 'reload schema';
