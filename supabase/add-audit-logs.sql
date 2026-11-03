-- Audit trail for Edge Function actions (run if upgrading an existing database)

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

drop policy if exists "audit_select_reviewer" on public.audit_logs;
create policy "audit_select_reviewer"
  on public.audit_logs for select to authenticated
  using (public.current_role() in ('manager', 'hr', 'admin'));

drop policy if exists "audit_insert_authenticated" on public.audit_logs;
create policy "audit_insert_authenticated"
  on public.audit_logs for insert to authenticated
  with check (actor_id = auth.uid());
