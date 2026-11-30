-- 002: Your own order for habits ("My order" in the Sort by menu).
-- Applied to the live database through the Supabase connector.
-- Each habit gets a position number; 1 is done first. Existing habits are
-- numbered in the order they were added. Safe to run more than once.

alter table public.habits add column if not exists position integer not null default 0;

-- Number each person's existing habits 1, 2, 3... in the order they were created.
update public.habits h
set position = numbered.n
from (
  select id, row_number() over (partition by user_id order by created_at, id) as n
  from public.habits
) numbered
where h.id = numbered.id and h.position = 0;

notify pgrst, 'reload schema';
