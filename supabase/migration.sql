-- ============================================================
-- Mach Es — Migration
-- Run this against an existing database that already has:
--   public.profiles, public.contact_messages,
--   their RLS policies, and the handle_new_user trigger.
-- Safe to re-run: uses IF NOT EXISTS / IF NOT EXISTS guards.
-- ============================================================

-- ── 1. New column on existing profiles table ────────────────
alter table public.profiles
  add column if not exists attendance_threshold integer default 75;

-- ── 2. Points log ───────────────────────────────────────────
create table if not exists public.points_log (
  id         uuid        default gen_random_uuid() primary key,
  user_id    uuid        references auth.users(id) on delete cascade,
  action     text        not null,
  points     integer     not null default 0,
  created_at timestamptz default now()
);
alter table public.points_log enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'points_log' and policyname = 'Users manage own points_log'
  ) then
    create policy "Users manage own points_log"
      on public.points_log for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 3. Streak freezes ───────────────────────────────────────
create table if not exists public.streak_freezes (
  id         uuid  default gen_random_uuid() primary key,
  user_id    uuid  references auth.users(id) on delete cascade,
  earned_on  date  not null,
  used_on    date,
  created_at timestamptz default now()
);
alter table public.streak_freezes enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'streak_freezes' and policyname = 'Users manage own streak_freezes'
  ) then
    create policy "Users manage own streak_freezes"
      on public.streak_freezes for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 4. Subjects ─────────────────────────────────────────────
create table if not exists public.subjects (
  id         uuid    default gen_random_uuid() primary key,
  user_id    uuid    references auth.users(id) on delete cascade,
  name       text    not null,
  position   integer default 0,
  created_at timestamptz default now()
);
alter table public.subjects enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'subjects' and policyname = 'Users manage own subjects'
  ) then
    create policy "Users manage own subjects"
      on public.subjects for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 5. Units ────────────────────────────────────────────────
create table if not exists public.units (
  id         uuid    default gen_random_uuid() primary key,
  subject_id uuid    references public.subjects(id) on delete cascade,
  name       text    not null,
  position   integer default 0
);
alter table public.units enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'units' and policyname = 'Users manage own units'
  ) then
    create policy "Users manage own units"
      on public.units for all
      using (
        exists (
          select 1 from public.subjects s
          where s.id = subject_id and s.user_id = auth.uid()
        )
      );
  end if;
end $$;

-- ── 6. Topics ───────────────────────────────────────────────
create table if not exists public.topics (
  id       uuid    default gen_random_uuid() primary key,
  unit_id  uuid    references public.units(id) on delete cascade,
  text     text    not null,
  done     boolean default false,
  position integer default 0
);
alter table public.topics enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'topics' and policyname = 'Users manage own topics'
  ) then
    create policy "Users manage own topics"
      on public.topics for all
      using (
        exists (
          select 1 from public.units u
          join public.subjects s on s.id = u.subject_id
          where u.id = unit_id and s.user_id = auth.uid()
        )
      );
  end if;
end $$;

-- ── 7. Timetables ───────────────────────────────────────────
create table if not exists public.timetables (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz default now()
);
alter table public.timetables enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'timetables' and policyname = 'Users manage own timetables'
  ) then
    create policy "Users manage own timetables"
      on public.timetables for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 8. Timetable sessions ───────────────────────────────────
create table if not exists public.timetable_sessions (
  id           uuid default gen_random_uuid() primary key,
  timetable_id uuid references public.timetables(id) on delete cascade,
  subject      text    not null,
  day          integer not null,
  start_time   text    not null,
  end_time     text    not null,
  color        text    default '#e63946'
);
alter table public.timetable_sessions enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'timetable_sessions' and policyname = 'Users manage own timetable_sessions'
  ) then
    create policy "Users manage own timetable_sessions"
      on public.timetable_sessions for all
      using (
        exists (
          select 1 from public.timetables t
          where t.id = timetable_id and t.user_id = auth.uid()
        )
      );
  end if;
end $$;

-- ── 9. Calendar events ──────────────────────────────────────
create table if not exists public.calendar_events (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references auth.users(id) on delete cascade,
  date       date not null,
  title      text not null,
  type       text default 'event',
  subject    text,
  created_at timestamptz default now()
);
alter table public.calendar_events enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'calendar_events' and policyname = 'Users manage own calendar_events'
  ) then
    create policy "Users manage own calendar_events"
      on public.calendar_events for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 10. Pomodoro sessions ───────────────────────────────────
create table if not exists public.pomodoro_sessions (
  id           uuid default gen_random_uuid() primary key,
  user_id      uuid references auth.users(id) on delete cascade,
  duration_mins integer not null,
  completed_at  timestamptz default now()
);
alter table public.pomodoro_sessions enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'pomodoro_sessions' and policyname = 'Users manage own pomodoro_sessions'
  ) then
    create policy "Users manage own pomodoro_sessions"
      on public.pomodoro_sessions for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 11. Daily logs ──────────────────────────────────────────
create table if not exists public.daily_logs (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references auth.users(id) on delete cascade,
  date       date not null,
  content    text,
  updated_at timestamptz default now(),
  unique (user_id, date)
);
alter table public.daily_logs enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'daily_logs' and policyname = 'Users manage own daily_logs'
  ) then
    create policy "Users manage own daily_logs"
      on public.daily_logs for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 12. Habits ──────────────────────────────────────────────
create table if not exists public.habits (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz default now()
);
alter table public.habits enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'habits' and policyname = 'Users manage own habits'
  ) then
    create policy "Users manage own habits"
      on public.habits for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 13. Habit checks ────────────────────────────────────────
create table if not exists public.habit_checks (
  id       uuid default gen_random_uuid() primary key,
  user_id  uuid references auth.users(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete cascade,
  date     date not null,
  unique (user_id, habit_id, date)
);
alter table public.habit_checks enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'habit_checks' and policyname = 'Users manage own habit_checks'
  ) then
    create policy "Users manage own habit_checks"
      on public.habit_checks for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 14. Attendance ──────────────────────────────────────────
create table if not exists public.attendance (
  id         uuid    default gen_random_uuid() primary key,
  user_id    uuid    references auth.users(id) on delete cascade,
  subject_id uuid    references public.subjects(id) on delete cascade,
  week_start date    not null,
  held       integer default 0,
  attended   integer default 0,
  unique (user_id, subject_id, week_start)
);
alter table public.attendance enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'attendance' and policyname = 'Users manage own attendance'
  ) then
    create policy "Users manage own attendance"
      on public.attendance for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- ── 15. Todos ───────────────────────────────────────────────
create table if not exists public.todos (
  id         uuid    default gen_random_uuid() primary key,
  user_id    uuid    references auth.users(id) on delete cascade,
  text       text    not null,
  done       boolean default false,
  created_at timestamptz default now()
);
alter table public.todos enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'todos' and policyname = 'Users manage own todos'
  ) then
    create policy "Users manage own todos"
      on public.todos for all
      using  (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;
