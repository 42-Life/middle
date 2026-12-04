-- ==========================================================================
-- Middle: privacy-friendly analytics
--
-- What this creates
--   daily_visits         one row per (visitor, day): powers visitor counts
--   puzzle_completions   one row per (visitor, day): powers completion + guesses
--   analytics_admins     the Supabase Auth user(s) allowed to see the stats
--   admin_summary()      overall stats (admin only)
--   admin_daily_stats()  per-day stats (admin only)
--
-- Security model (no SECURITY DEFINER anywhere)
--   * Everything is protected twice: GRANTs decide which roles can touch an
--     object, and Row Level Security decides which rows they can touch.
--   * Anyone (anon) may INSERT a visit or completion. They can never read.
--   * Only users listed in analytics_admins can SELECT, or run the stats.
--
-- Nothing personal is stored: visitor_id is a random UUID the browser makes up.
-- Run this whole file once in the Supabase SQL Editor.
-- ==========================================================================


-- ---------- Tables ----------

create table if not exists public.analytics_admins (
                                                       user_id uuid primary key references auth.users (id) on delete cascade
    );

create table if not exists public.daily_visits (
                                                   visitor_id    uuid        not null,
                                                   visit_date    date        not null,   -- the puzzle's date, as the visitor's browser sees it
                                                   first_seen_at timestamptz not null default now(),
    primary key (visitor_id, visit_date)  -- repeat visits on the same day are ignored
    );

create index if not exists daily_visits_visit_date_idx
    on public.daily_visits (visit_date);

create table if not exists public.puzzle_completions (
                                                         visitor_id   uuid        not null,
                                                         puzzle_date  date        not null,
                                                         puzzle_id    text        not null check (char_length(puzzle_id) between 1 and 64),
    guesses      smallint    not null check (guesses between 1 and 200),
    completed_at timestamptz not null default now(),
    primary key (visitor_id, puzzle_date) -- first completion of the day counts
    );

create index if not exists puzzle_completions_puzzle_date_idx
    on public.puzzle_completions (puzzle_date);


-- ---------- Grants (who may touch each table at all) ----------
-- Start from nothing: Supabase may have auto-granted access on new tables.

revoke all on public.analytics_admins,
    public.daily_visits,
    public.puzzle_completions
    from anon, authenticated;

-- Visitors (signed in or not) may only add rows.
grant insert on public.daily_visits, public.puzzle_completions
  to anon, authenticated;

-- Signed-in users may attempt to read; RLS below limits that to admins.
grant select on public.daily_visits, public.puzzle_completions, public.analytics_admins
    to authenticated;


-- ---------- Row Level Security (which rows) ----------

alter table public.analytics_admins   enable row level security;
alter table public.daily_visits       enable row level security;
alter table public.puzzle_completions enable row level security;

-- An admin can see their own row in analytics_admins (and nobody else's).
-- The other policies rely on this to ask "is the caller an admin?".
create policy "admins can see their own admin row"
  on public.analytics_admins for select to authenticated
                                            using ((select auth.uid()) = user_id);

-- Visits: anyone may add one, but only for a date near today. This stops
-- garbage dates (the window is wide enough for every time zone).
create policy "anyone can record a visit"
  on public.daily_visits for insert to anon, authenticated
  with check (visit_date between current_date - 2 and current_date + 2);

create policy "admins can read visits"
  on public.daily_visits for select to authenticated
                                               using (exists (
                                               select 1 from public.analytics_admins a
                                               where a.user_id = (select auth.uid())
                                               ));

-- Completions: same idea.
create policy "anyone can record a completion"
  on public.puzzle_completions for insert to anon, authenticated
  with check (puzzle_date between current_date - 2 and current_date + 2);

create policy "admins can read completions"
  on public.puzzle_completions for select to authenticated
                                                     using (exists (
                                                     select 1 from public.analytics_admins a
                                                     where a.user_id = (select auth.uid())
                                                     ));


-- ---------- Stats functions (admin only) ----------
-- Both run as the CALLER (security invoker is the default), so RLS applies.
-- They also check for admin explicitly, so a non-admin gets a clear error
-- instead of an empty result.
--
-- Definitions:
--   visitors            distinct visitors who loaded that day's puzzle
--   completions         visitors who loaded the puzzle AND finished it that day
--   completion_rate     completions / visitors
--   avg_guesses         average moves taken by those completers
--   avg_daily_visitors  total visitor-days / calendar days from first to last
--                       day with data (days with zero visitors count as zero)

create or replace function public.admin_summary()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
result jsonb;
begin
  if not exists (
    select 1 from public.analytics_admins a where a.user_id = (select auth.uid())
  ) then
    raise exception 'not authorized' using errcode = '42501';
end if;

with v as (
    select count(*)                  as visit_days,
           count(distinct visitor_id) as visitors,
           min(visit_date)           as first_day,
           max(visit_date)           as last_day
    from public.daily_visits
),
     matched as (
         select pc.visitor_id, pc.guesses
         from public.puzzle_completions pc
                  join public.daily_visits dv
                       on dv.visitor_id = pc.visitor_id and dv.visit_date = pc.puzzle_date
     ),
     c as (
         select count(*)                   as completions,
                count(distinct visitor_id) as completers,
                round(avg(guesses), 2)     as avg_guesses
         from matched
     )
select jsonb_build_object(
               'total_visitors',      v.visitors,
               'avg_daily_visitors',  case when v.visit_days = 0 then null
                                           else round(v.visit_days::numeric / (v.last_day - v.first_day + 1), 2) end,
               'first_day',           v.first_day,
               'last_day',            v.last_day,
               'total_completions',   c.completions,
               'unique_completers',   c.completers,
               'completion_rate',     case when v.visit_days = 0 then null
                                           else round(c.completions::numeric / v.visit_days, 4) end,
               'avg_guesses',         c.avg_guesses
       )
into result
from v, c;

return result;
end;
$$;

create or replace function public.admin_daily_stats()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
result jsonb;
begin
  if not exists (
    select 1 from public.analytics_admins a where a.user_id = (select auth.uid())
  ) then
    raise exception 'not authorized' using errcode = '42501';
end if;

with bounds as (
    select min(visit_date) as lo, max(visit_date) as hi from public.daily_visits
),
     days as (   -- every calendar day in range, so quiet days still show up as zero
         select d::date as day
from bounds, generate_series(bounds.lo::timestamp, bounds.hi::timestamp, interval '1 day') as d
where bounds.lo is not null
    ),
    v as (
select visit_date as day, count(*) as visitors
from public.daily_visits
group by visit_date
    ),
    c as (
select pc.puzzle_date as day,
    count(*)                as completions,
    round(avg(pc.guesses), 2) as avg_guesses
from public.puzzle_completions pc
    join public.daily_visits dv
on dv.visitor_id = pc.visitor_id and dv.visit_date = pc.puzzle_date
group by pc.puzzle_date
    )
select coalesce(
               jsonb_agg(
                       jsonb_build_object(
                               'day',             days.day,
                               'visitors',        coalesce(v.visitors, 0),
                               'completions',     coalesce(c.completions, 0),
                               'completion_rate', case when coalesce(v.visitors, 0) = 0 then null
                                                       else round(coalesce(c.completions, 0)::numeric / v.visitors, 4) end,
                               'avg_guesses',     c.avg_guesses
                       )
                           order by days.day desc
               ),
               '[]'::jsonb
       )
into result
from days
         left join v on v.day = days.day
         left join c on c.day = days.day;

return result;
end;
$$;

-- Functions are callable by everyone unless told otherwise, so lock them down
-- and then allow signed-in users only (the admin check above does the rest).
revoke all on function public.admin_summary()     from public, anon, authenticated;
revoke all on function public.admin_daily_stats() from public, anon, authenticated;
grant execute on function public.admin_summary()     to authenticated;
grant execute on function public.admin_daily_stats() to authenticated;


-- ---------- AFTER running the above: make yourself an admin ----------
-- 1. Supabase Dashboard > Authentication > Users > Add user (email + password).
-- 2. Copy that user's UID, then run:
--
--      insert into public.analytics_admins (user_id) values ('PASTE-USER-UID-HERE');
--
-- 3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".