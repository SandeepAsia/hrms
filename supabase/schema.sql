-- WorkHub HRMS — database schema (Supabase SQL Editor)
-- Enable Email auth: Authentication → Providers

do $$ begin
  create type public.app_role as enum ('employee', 'manager', 'hr', 'admin');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.app_role not null default 'employee',
  created_at timestamptz not null default now()
);

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  leave_type text not null default 'Annual',
  start_date date not null,
  end_date date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  request_type text not null default 'general',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approver_id uuid references public.profiles (id),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null,
  check_in timestamptz,
  check_out timestamptz,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, work_date)
);

alter table public.profiles enable row level security;
alter table public.leave_requests enable row level security;
alter table public.approval_requests enable row level security;
alter table public.announcements enable row level security;
alter table public.attendance_records enable row level security;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

-- Helper: current user role
create or replace function public.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Profiles
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select to authenticated using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update to authenticated using (id = auth.uid());

drop policy if exists "profiles_update_hr" on public.profiles;
create policy "profiles_update_hr"
  on public.profiles for update to authenticated
  using (public.current_role() in ('hr', 'admin'));

-- Leave: own rows + managers/hr/admin see all
drop policy if exists "leave_select" on public.leave_requests;
create policy "leave_select"
  on public.leave_requests for select to authenticated
  using (
    user_id = auth.uid()
    or public.current_role() in ('manager', 'hr', 'admin')
  );

drop policy if exists "leave_insert_own" on public.leave_requests;
create policy "leave_insert_own"
  on public.leave_requests for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "leave_update_reviewer" on public.leave_requests;
create policy "leave_update_reviewer"
  on public.leave_requests for update to authenticated
  using (public.current_role() in ('manager', 'hr', 'admin'));

drop policy if exists "leave_update_own" on public.leave_requests;
create policy "leave_update_own"
  on public.leave_requests for update to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "leave_delete_own" on public.leave_requests;
create policy "leave_delete_own"
  on public.leave_requests for delete to authenticated
  using (user_id = auth.uid() and status = 'pending');

-- Approvals
drop policy if exists "approvals_select" on public.approval_requests;
create policy "approvals_select"
  on public.approval_requests for select to authenticated
  using (
    requester_id = auth.uid()
    or approver_id = auth.uid()
    or public.current_role() in ('manager', 'hr', 'admin')
  );

drop policy if exists "approvals_insert_own" on public.approval_requests;
create policy "approvals_insert_own"
  on public.approval_requests for insert to authenticated
  with check (requester_id = auth.uid());

drop policy if exists "approvals_update_reviewer" on public.approval_requests;
create policy "approvals_update_reviewer"
  on public.approval_requests for update to authenticated
  using (
    approver_id = auth.uid()
    or public.current_role() in ('manager', 'hr', 'admin')
  );

drop policy if exists "approvals_update_own" on public.approval_requests;
create policy "approvals_update_own"
  on public.approval_requests for update to authenticated
  using (requester_id = auth.uid() and status = 'pending')
  with check (requester_id = auth.uid() and status = 'pending');

drop policy if exists "approvals_delete_own" on public.approval_requests;
create policy "approvals_delete_own"
  on public.approval_requests for delete to authenticated
  using (requester_id = auth.uid() and status = 'pending');

-- Announcements: published visible to all; drafts to hr/admin
drop policy if exists "announcements_select" on public.announcements;
create policy "announcements_select"
  on public.announcements for select to authenticated
  using (
    status = 'published'
    or public.current_role() in ('hr', 'admin')
    or created_by = auth.uid()
  );

drop policy if exists "announcements_insert_hr" on public.announcements;
create policy "announcements_insert_hr"
  on public.announcements for insert to authenticated
  with check (public.current_role() in ('hr', 'admin') and created_by = auth.uid());

drop policy if exists "announcements_update_hr" on public.announcements;
create policy "announcements_update_hr"
  on public.announcements for update to authenticated
  using (public.current_role() in ('hr', 'admin'));

drop policy if exists "attendance_select" on public.attendance_records;
create policy "attendance_select"
  on public.attendance_records for select to authenticated
  using (
    user_id = auth.uid()
    or public.current_role() in ('manager', 'hr', 'admin')
  );

drop policy if exists "attendance_insert_own" on public.attendance_records;
create policy "attendance_insert_own"
  on public.attendance_records for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "attendance_update_own" on public.attendance_records;
create policy "attendance_update_own"
  on public.attendance_records for update to authenticated
  using (user_id = auth.uid());

drop policy if exists "audit_select_reviewer" on public.audit_logs;
create policy "audit_select_reviewer"
  on public.audit_logs for select to authenticated
  using (public.current_role() in ('manager', 'hr', 'admin'));

drop policy if exists "audit_insert_authenticated" on public.audit_logs;
create policy "audit_insert_authenticated"
  on public.audit_logs for insert to authenticated
  with check (actor_id = auth.uid());

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'employee')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
