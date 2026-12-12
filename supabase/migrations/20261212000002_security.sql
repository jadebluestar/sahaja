-- Sahaja security: helper functions, explicit grants, Row Level Security.
--
-- Principles
--  * RLS is enabled on every table.
--  * Table privileges are granted explicitly (column-level where it matters) so the
--    browser can never write status, role, verification or price fields directly.
--  * Every sensitive state transition happens inside a SECURITY DEFINER function
--    (see 20261212000003_workflow.sql) that re-checks ownership and state.

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role = 'admin'
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.account_status = 'active'
  );
$$;

-- Is the current user a party (customer or provider) to a live/past booking for this request?
create or replace function public.is_request_party(p_request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.request_id = p_request
      and (select auth.uid()) in (b.customer_id, b.provider_id)
  ) or exists (
    select 1 from public.applications a
    where a.request_id = p_request and a.provider_id = (select auth.uid())
  );
$$;

create or replace function public.owns_request(p_request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.service_requests r
    where r.id = p_request and r.customer_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_request_party(uuid) from public, anon;
revoke execute on function public.owns_request(uuid) from public, anon;
revoke execute on function public.is_active_user() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin(), public.is_active_user(),
  public.is_request_party(uuid), public.owns_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reset default privileges on our tables, then grant explicitly.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

-- Reference data
grant select on public.localities to anon, authenticated;
grant select on public.service_categories to anon, authenticated;
grant insert, update, delete on public.service_categories to authenticated; -- RLS: admins only

-- Profiles: readable by signed-in users; only safe columns are updatable by the owner.
grant select on public.profiles to authenticated;
grant update (full_name, area, bio, avatar_path, active_mode, onboarded) on public.profiles to authenticated;

grant select on public.user_roles to authenticated;

grant select, insert, delete on public.provider_profiles to authenticated;
grant update (headline, about, experience_years, service_radius_km, available_days,
  available_from, available_until, is_accepting_work) on public.provider_profiles to authenticated;

grant select, delete on public.provider_services to authenticated;
grant insert (provider_id, category_id, description, skills, rate_hint) on public.provider_services to authenticated;
grant update (description, skills, rate_hint) on public.provider_services to authenticated;

-- Credentials: owner inserts metadata (status defaults to pending); reviews are RPC-only.
grant select, delete on public.credentials to authenticated;
grant insert (provider_id, category_id, title, credential_type, issuer, issued_on, expires_on, file_path)
  on public.credentials to authenticated;

grant select on public.verification_checks to authenticated;

grant select, delete on public.service_requests to authenticated;
grant insert (customer_id, category_id, title, description, required_skills, area, preferred_date,
  start_time, duration_hours, budget_amount, budget_type, instructions, photo_paths, status)
  on public.service_requests to authenticated;
grant update (category_id, title, description, required_skills, area, preferred_date,
  start_time, duration_hours, budget_amount, budget_type, instructions, photo_paths, status)
  on public.service_requests to authenticated;

grant select on public.applications to authenticated;
grant select on public.bookings to authenticated;
-- booking_codes: no grants at all.
grant select on public.reviews to authenticated;

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select on public.reports to authenticated;
grant insert (reporter_id, reported_user_id, booking_id, request_id, reason, details)
  on public.reports to authenticated;

grant select on public.audit_events to authenticated; -- RLS: admins only

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.localities enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.service_categories enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.provider_services enable row level security;
alter table public.credentials enable row level security;
alter table public.verification_checks enable row level security;
alter table public.service_requests enable row level security;
alter table public.applications enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_codes enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.audit_events enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
create policy "localities readable" on public.localities
  for select to anon, authenticated using (true);

-- profiles
create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- user_roles: a user can see their own roles; admins see all. No client writes.
create policy "own roles readable" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

-- service_categories
create policy "active categories readable" on public.service_categories
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "admins insert categories" on public.service_categories
  for insert to authenticated with check (public.is_admin());
create policy "admins update categories" on public.service_categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete categories" on public.service_categories
  for delete to authenticated using (public.is_admin());

-- provider_profiles
create policy "provider profiles readable" on public.provider_profiles
  for select to authenticated using (true);
create policy "users create own provider profile" on public.provider_profiles
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_active_user());
create policy "users update own provider profile" on public.provider_profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users delete own provider profile" on public.provider_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

-- provider_services
create policy "provider services readable" on public.provider_services
  for select to authenticated using (true);
create policy "providers add own services" on public.provider_services
  for insert to authenticated with check (provider_id = (select auth.uid()) and public.is_active_user());
create policy "providers update own services" on public.provider_services
  for update to authenticated
  using (provider_id = (select auth.uid())) with check (provider_id = (select auth.uid()));
create policy "providers delete own services" on public.provider_services
  for delete to authenticated using (provider_id = (select auth.uid()));

-- credentials (full rows incl. file path: owner + admins only)
create policy "own credentials or admin" on public.credentials
  for select to authenticated using (provider_id = (select auth.uid()) or public.is_admin());
create policy "providers submit own credentials" on public.credentials
  for insert to authenticated with check (
    provider_id = (select auth.uid())
    and public.is_active_user()
    and file_path like ((select auth.uid())::text || '/%')
  );
create policy "providers delete own unreviewed credentials" on public.credentials
  for delete to authenticated using (
    provider_id = (select auth.uid()) and status in ('pending', 'rejected')
  );

-- verification_checks
create policy "own checks or admin" on public.verification_checks
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

-- service_requests
create policy "requests visible to owner, open to all, parties, admins" on public.service_requests
  for select to authenticated using (
    customer_id = (select auth.uid())
    or status = 'open'
    or public.is_request_party(id)
    or public.is_admin()
  );
create policy "customers create own requests" on public.service_requests
  for insert to authenticated with check (
    customer_id = (select auth.uid())
    and status in ('draft', 'open')
    and public.is_active_user()
  );
create policy "customers edit own unassigned requests" on public.service_requests
  for update to authenticated
  using (customer_id = (select auth.uid()) and status in ('draft', 'open'))
  with check (customer_id = (select auth.uid()) and status in ('draft', 'open') and public.is_active_user());
create policy "customers delete own drafts" on public.service_requests
  for delete to authenticated using (customer_id = (select auth.uid()) and status = 'draft');

-- applications: provider sees own, request owner sees applications to their request
create policy "applications visible to applicant, request owner, admins" on public.applications
  for select to authenticated using (
    provider_id = (select auth.uid())
    or public.owns_request(request_id)
    or public.is_admin()
  );

-- bookings
create policy "bookings visible to parties and admins" on public.bookings
  for select to authenticated using (
    (select auth.uid()) in (customer_id, provider_id) or public.is_admin()
  );

-- booking_codes: no policies -> no client access.

-- reviews are public to signed-in users (trust signal); no client edits.
create policy "reviews readable" on public.reviews
  for select to authenticated using (true);

-- notifications
create policy "own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

-- reports
create policy "own reports or admin" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()) or public.is_admin());
create policy "users file reports" on public.reports
  for insert to authenticated with check (
    reporter_id = (select auth.uid())
    and (reported_user_id is null or reported_user_id <> (select auth.uid()))
  );

-- audit
create policy "admins read audit" on public.audit_events
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Guard trigger on service_requests: cannot move an open request with live
-- applications back to draft, and published_at is managed here.
-- ---------------------------------------------------------------------------
create or replace function public.guard_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'open' and new.status = 'draft' then
    if exists (select 1 from public.applications a where a.request_id = old.id and a.status = 'pending') then
      raise exception 'This request already has applications and cannot be moved back to draft.'
        using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'open' and (tg_op = 'INSERT' or old.status is distinct from 'open') then
    if new.preferred_date < (now() at time zone 'Asia/Kolkata')::date then
      raise exception 'The preferred date is in the past.' using errcode = 'P0001';
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end;
$$;
create trigger service_requests_guard before insert or update on public.service_requests
  for each row execute function public.guard_request_update();

-- Credentials guard: a provider cannot point a credential at another user's file.
-- (Enforced by the RLS check above; status/reviewer columns are not insertable.)

-- ---------------------------------------------------------------------------
-- Public credential summary (no file paths, no rejection reasons, rejected hidden)
-- Runs with owner rights by design so customers can see review status without
-- being able to read the private credential rows or files.
-- ---------------------------------------------------------------------------
create view public.credential_summaries
with (security_invoker = false)
as
  select
    c.id,
    c.provider_id,
    c.category_id,
    c.title,
    c.credential_type,
    c.issuer,
    case when c.status = 'approved' and c.expires_on is not null and c.expires_on < current_date
      then 'expired' else c.status end as status,
    c.expires_on,
    c.reviewed_at,
    c.created_at
  from public.credentials c
  where c.status <> 'rejected';

revoke all on public.credential_summaries from anon, authenticated;
grant select on public.credential_summaries to authenticated;
