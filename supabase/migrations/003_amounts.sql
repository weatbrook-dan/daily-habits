-- 003: Log an amount with a habit (for example, insulin: 10 units).
-- Applied to the live database through the Supabase connector.
-- Only adds new optional fields; existing habits and check-offs don't change.
-- The privacy rules from 001 already cover these fields. Safe to run more than once.

-- Habits: is an amount logged, and what is it measured in?
alter table public.habits
  add column if not exists track_amount boolean not null default false,
  add column if not exists amount_unit text not null default ''
    check (char_length(amount_unit) <= 20);

-- Check-offs: the amount for that day (empty when none was logged).
alter table public.habit_checks
  add column if not exists amount numeric(8, 2)
    check (amount between 0 and 999999.99);

notify pgrst, 'reload schema';
