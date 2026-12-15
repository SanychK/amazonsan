-- AMAZONSAN AI Studio: run this script once in Supabase SQL Editor.
-- Stores complete AI Studio projects in the cloud for the signed-in administrator.

create table if not exists public.ai_studio_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_studio_projects_user_updated_idx
  on public.ai_studio_projects (user_id, updated_at desc);

alter table public.ai_studio_projects enable row level security;

drop policy if exists "admins manage own AI Studio projects" on public.ai_studio_projects;
create policy "admins manage own AI Studio projects"
  on public.ai_studio_projects
  for all
  to authenticated
  using (private.is_admin() and user_id = auth.uid())
  with check (private.is_admin() and user_id = auth.uid());

