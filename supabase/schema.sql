-- ============================================================
-- Mach Es — Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- Profiles table (extends auth.users)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  name text,
  age integer,
  profession text check (profession in ('Student', 'Working Professional')),
  purpose text check (purpose in ('Productivity', 'Exploring', 'Other')),
  theme text default 'spiderman',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Contact messages table
create table if not exists public.contact_messages (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz default now()
);

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.contact_messages enable row level security;

-- Profiles: users can only read/write their own profile
do $$ begin
  if not exists (select 1 from pg_policies where tablename='profiles' and policyname='Users can view own profile') then
    execute 'create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id)';
  end if;
  if not exists (select 1 from pg_policies where tablename='profiles' and policyname='Users can insert own profile') then
    execute 'create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id)';
  end if;
  if not exists (select 1 from pg_policies where tablename='profiles' and policyname='Users can update own profile') then
    execute 'create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id)';
  end if;
end $$;

-- Contact messages: anyone can insert (public form), no one can read via client
create policy "Anyone can submit contact message"
  on public.contact_messages for insert
  with check (true);

-- ============================================================
-- Auto-create profile row on signup (optional trigger)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Mach Es — Dashboard Tables (append to existing schema)
-- ============================================================

-- Points log
create table if not exists public.points_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  action text not null,
  points integer not null default 0,
  created_at timestamptz default now()
);
alter table public.points_log enable row level security;
create policy "Users manage own points_log" on public.points_log for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Streak freezes
create table if not exists public.streak_freezes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  earned_on date not null,
  used_on date,
  created_at timestamptz default now()
);
alter table public.streak_freezes enable row level security;
create policy "Users manage own streak_freezes" on public.streak_freezes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Subjects
create table if not exists public.subjects (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  position integer default 0,
  created_at timestamptz default now()
);
alter table public.subjects enable row level security;
create policy "Users manage own subjects" on public.subjects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Units
create table if not exists public.units (
  id uuid default gen_random_uuid() primary key,
  subject_id uuid references public.subjects(id) on delete cascade,
  name text not null,
  position integer default 0
);
alter table public.units enable row level security;
create policy "Users manage own units" on public.units for all using (
  exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
);

-- Topics
create table if not exists public.topics (
  id uuid default gen_random_uuid() primary key,
  unit_id uuid references public.units(id) on delete cascade,
  text text not null,
  done boolean default false,
  position integer default 0
);
alter table public.topics enable row level security;
create policy "Users manage own topics" on public.topics for all using (
  exists (
    select 1 from public.units u
    join public.subjects s on s.id = u.subject_id
    where u.id = unit_id and s.user_id = auth.uid()
  )
);

-- Timetables
create table if not exists public.timetables (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);
alter table public.timetables enable row level security;
create policy "Users manage own timetables" on public.timetables for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Timetable sessions
create table if not exists public.timetable_sessions (
  id uuid default gen_random_uuid() primary key,
  timetable_id uuid references public.timetables(id) on delete cascade,
  subject text not null,
  day integer not null,
  start_time text not null,
  end_time text not null,
  color text default '#e63946'
);
alter table public.timetable_sessions enable row level security;
create policy "Users manage own timetable_sessions" on public.timetable_sessions for all using (
  exists (select 1 from public.timetables t where t.id = timetable_id and t.user_id = auth.uid())
);

-- Calendar events
create table if not exists public.calendar_events (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  date date not null,
  title text not null,
  type text default 'event',
  subject text,
  created_at timestamptz default now()
);
alter table public.calendar_events enable row level security;
create policy "Users manage own calendar_events" on public.calendar_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Pomodoro sessions
create table if not exists public.pomodoro_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  duration_mins integer not null,
  completed_at timestamptz default now()
);
alter table public.pomodoro_sessions enable row level security;
create policy "Users manage own pomodoro_sessions" on public.pomodoro_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Daily logs
create table if not exists public.daily_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  date date not null,
  content text,
  updated_at timestamptz default now(),
  unique(user_id, date)
);
alter table public.daily_logs enable row level security;
create policy "Users manage own daily_logs" on public.daily_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Habits
create table if not exists public.habits (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);
alter table public.habits enable row level security;
create policy "Users manage own habits" on public.habits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Habit checks
create table if not exists public.habit_checks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete cascade,
  date date not null,
  unique(user_id, habit_id, date)
);
alter table public.habit_checks enable row level security;
create policy "Users manage own habit_checks" on public.habit_checks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Attendance
create table if not exists public.attendance (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  week_start date not null,
  held integer default 0,
  attended integer default 0,
  unique(user_id, subject_id, week_start)
);
alter table public.attendance enable row level security;
create policy "Users manage own attendance" on public.attendance for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Todos
create table if not exists public.todos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  text text not null,
  done boolean default false,
  created_at timestamptz default now()
);
alter table public.todos enable row level security;
create policy "Users manage own todos" on public.todos for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Add attendance_threshold to profiles if not exists
alter table public.profiles add column if not exists attendance_threshold integer default 75;
