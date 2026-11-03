-- Run if you already deployed schema before edit/delete policies were added

drop policy if exists "profiles_update_hr" on public.profiles;
create policy "profiles_update_hr"
  on public.profiles for update to authenticated
  using (public.current_role() in ('hr', 'admin'));

drop policy if exists "leave_update_own" on public.leave_requests;
create policy "leave_update_own"
  on public.leave_requests for update to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "leave_delete_own" on public.leave_requests;
create policy "leave_delete_own"
  on public.leave_requests for delete to authenticated
  using (user_id = auth.uid() and status = 'pending');

drop policy if exists "approvals_update_own" on public.approval_requests;
create policy "approvals_update_own"
  on public.approval_requests for update to authenticated
  using (requester_id = auth.uid() and status = 'pending')
  with check (requester_id = auth.uid() and status = 'pending');

drop policy if exists "approvals_delete_own" on public.approval_requests;
create policy "approvals_delete_own"
  on public.approval_requests for delete to authenticated
  using (requester_id = auth.uid() and status = 'pending');
