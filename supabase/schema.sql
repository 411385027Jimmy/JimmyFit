-- IronFlow AI (JimmyFit) Cloud Sync Schema for Supabase
-- 請在 Supabase Dashboard -> SQL Editor 貼上並執行此段 SQL

create table if not exists public.user_fitness_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  user_profile jsonb,
  active_plan_id text,
  workout_plans jsonb not null default '[]'::jsonb,
  workout_logs jsonb not null default '[]'::jsonb,
  body_metrics jsonb not null default '[]'::jsonb,
  custom_exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 啟用 Row Level Security (RLS)：確保每位使用者只能讀寫自己的資料
alter table public.user_fitness_data enable row level security;

drop policy if exists "Users can read own fitness data" on public.user_fitness_data;
create policy "Users can read own fitness data"
  on public.user_fitness_data
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own fitness data" on public.user_fitness_data;
create policy "Users can insert own fitness data"
  on public.user_fitness_data
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own fitness data" on public.user_fitness_data;
create policy "Users can update own fitness data"
  on public.user_fitness_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
