-- Run once if you already applied an older schema.sql (adds attendance module)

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

alter table public.attendance_records enable row level security;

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
