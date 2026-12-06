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

-- 授權已登入使用者 (authenticated) 操作此資料表（搭配下方 RLS 確保只能存取本人資料）
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.user_fitness_data to authenticated;

-- 啟用 Row Level Security (RLS)：確保每位使用者只能讀寫自己的資料
alter table public.user_fitness_data enable row level security;

drop policy if exists "Users can read own fitness data" on public.user_fitness_data;
create policy "Users can read own fitness data"
  on public.user_fitness_data
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own fitness data" on public.user_fitness_data;
create policy "Users can insert own fitness data"
  on public.user_fitness_data
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own fitness data" on public.user_fitness_data;
create policy "Users can update own fitness data"
  on public.user_fitness_data
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
