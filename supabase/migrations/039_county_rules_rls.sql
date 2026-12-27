-- Enable row-level security on county_rules.
-- Service-role access continues to bypass RLS. Browser and user-scoped
-- clients may read or write only when the caller is an admin.

alter table public.county_rules enable row level security;

drop policy if exists "Admins can read county rules" on public.county_rules;
create policy "Admins can read county rules"
  on public.county_rules
  for select
  using (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists "Admins can insert county rules" on public.county_rules;
create policy "Admins can insert county rules"
  on public.county_rules
  for insert
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists "Admins can update county rules" on public.county_rules;
create policy "Admins can update county rules"
  on public.county_rules
  for update
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists "Admins can delete county rules" on public.county_rules;
create policy "Admins can delete county rules"
  on public.county_rules
  for delete
  using (exists (select 1 from public.admin_users where user_id = auth.uid()));
