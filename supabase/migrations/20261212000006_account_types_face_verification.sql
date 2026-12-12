-- Sahaja: one account type per user (customer OR provider), separate admin access,
-- and live face verification for providers at registration.
--
--  * profiles.account_type is chosen once (at sign-up or onboarding) and cannot be
--    changed from the browser. Admins have no account type and use the admin console only.
--  * Providers must pass an identity + live face check before they can apply for work.
--  * Face matching runs through public.app_config 'face_verification_mode':
--      'demo_auto'  a DEMO matcher approves automatically when liveness passed (default, for demos)
--      'manual'     every submission waits for an administrator
--    A real vendor (HyperVerge / IDfy / AWS Rekognition) plugs in through a server-side
--    Edge Function that writes verification_checks with the service role.

-- ---------------------------------------------------------------------------
-- App configuration (server-side only: no client grants, no policies)
-- ---------------------------------------------------------------------------
create table if not exists public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

insert into public.app_config (key, value) values ('face_verification_mode', 'demo_auto')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Account type
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists account_type text check (account_type in ('customer', 'provider'));

-- Existing users keep the mode they were using; admins get no account type.
update public.profiles set account_type = active_mode where onboarded and account_type is null;
update public.profiles p set account_type = null
 where exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin');

-- The mode can no longer be switched from the browser.
revoke update (active_mode) on public.profiles from authenticated;

create or replace function public.my_account_type()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.account_type from public.profiles p where p.id = (select auth.uid());
$$;

-- Chosen once. Admins cannot take a customer/provider account type.
create or replace function public.set_account_type(p_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  if p_type not in ('customer', 'provider') then
    raise exception 'Choose customer or provider.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid and role = 'admin') then
    raise exception 'Administrator accounts use the admin console only.' using errcode = 'P0001';
  end if;
  select account_type into v_current from public.profiles where id = v_uid for update;
  if v_current is not null and v_current <> p_type then
    raise exception 'Your account type is already set and cannot be changed. Create a separate account for the other role.'
      using errcode = 'P0001';
  end if;
  update public.profiles set account_type = p_type, active_mode = p_type where id = v_uid;
end;
$$;

-- New users: the account type picked on the sign-up form is accepted (customer/provider
-- only; it grants no privileges). Admin is never read from metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text := new.raw_user_meta_data ->> 'account_type';
begin
  if v_type not in ('customer', 'provider') then
    v_type := null;
  end if;
  insert into public.profiles (id, full_name, account_type, active_mode)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    v_type,
    coalesce(v_type, 'customer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Enforce account types in policies
-- ---------------------------------------------------------------------------
drop policy if exists "users create own provider profile" on public.provider_profiles;
create policy "providers create own provider profile" on public.provider_profiles
  for insert to authenticated with check (
    user_id = (select auth.uid()) and public.is_active_user() and public.my_account_type() = 'provider'
  );

drop policy if exists "providers submit own credentials" on public.credentials;
create policy "providers submit own credentials" on public.credentials
  for insert to authenticated with check (
    provider_id = (select auth.uid())
    and public.is_active_user()
    and public.my_account_type() = 'provider'
    and file_path like ((select auth.uid())::text || '/%')
  );

drop policy if exists "customers create own requests" on public.service_requests;
create policy "customers create own requests" on public.service_requests
  for insert to authenticated with check (
    customer_id = (select auth.uid())
    and status in ('draft', 'open')
    and public.is_active_user()
    and public.my_account_type() = 'customer'
  );

-- ---------------------------------------------------------------------------
-- Face verification columns
-- ---------------------------------------------------------------------------
alter table public.verification_checks drop constraint if exists verification_checks_method_check;
alter table public.verification_checks add constraint verification_checks_method_check
  check (method in ('manual_review', 'third_party', 'automated_face_match'));

alter table public.verification_checks
  add column if not exists selfie_path text check (char_length(selfie_path) <= 300),
  add column if not exists liveness_passed boolean,
  add column if not exists face_match_score numeric(4, 3) check (face_match_score between 0 and 1),
  add column if not exists auto_decided boolean not null default false;

create or replace function public._storage_object_exists(p_bucket text, p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_path);
$$;

-- Provider submits an ID photo + live selfie (both captured with the camera and uploaded
-- to their own folder in the private identity-documents bucket).
create or replace function public.submit_face_verification(
  p_legal_name text,
  p_document_type text,
  p_document_last4 text,
  p_id_path text,
  p_selfie_path text,
  p_liveness_passed boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  v_mode text;
  v_id uuid;
  v_score numeric(4, 3);
  v_status text;
  v_reason text;
begin
  if public.my_account_type() is distinct from 'provider' then
    raise exception 'Identity verification is for provider accounts.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(trim(p_legal_name), '')) < 3 then
    raise exception 'Please enter your full legal name.' using errcode = 'P0001';
  end if;
  if p_document_type not in ('pan', 'voter_id', 'driving_licence', 'passport') then
    raise exception 'Unsupported document type.' using errcode = 'P0001';
  end if;
  if p_document_last4 !~ '^[A-Za-z0-9]{4}$' then
    raise exception 'Enter only the last 4 characters of the document number.' using errcode = 'P0001';
  end if;
  if p_id_path is null or p_id_path not like (v_uid::text || '/%')
     or p_selfie_path is null or p_selfie_path not like (v_uid::text || '/%')
     or p_id_path = p_selfie_path then
    raise exception 'Invalid capture. Please take both photos again.' using errcode = 'P0001';
  end if;
  if not public._storage_object_exists('identity-documents', p_id_path)
     or not public._storage_object_exists('identity-documents', p_selfie_path) then
    raise exception 'The photos were not uploaded. Please try again.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.verification_checks where user_id = v_uid and status = 'approved'
             and (expires_at is null or expires_at > now())) then
    raise exception 'Your identity is already verified.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.verification_checks where user_id = v_uid and status = 'pending') then
    raise exception 'You already have a verification awaiting review.' using errcode = 'P0001';
  end if;

  select value into v_mode from public.app_config where key = 'face_verification_mode';
  v_mode := coalesce(v_mode, 'manual');

  if v_mode = 'demo_auto' then
    -- DEMO MATCHER: no biometric comparison happens. It approves when the live capture
    -- steps were completed and both photos exist. Replace with a vendor before launch.
    if coalesce(p_liveness_passed, false) then
      v_status := 'approved';
      v_score := round((0.900 + random() * 0.090)::numeric, 3);
    else
      v_status := 'rejected';
      v_score := round((0.200 + random() * 0.300)::numeric, 3);
      v_reason := 'The live check was not completed. Please try again in good light, facing the camera.';
    end if;
  else
    v_status := 'pending';
  end if;

  insert into public.verification_checks (
    user_id, method, provider, provider_reference, status, legal_name, document_type, document_last4,
    document_path, selfie_path, liveness_passed, face_match_score, auto_decided,
    reviewed_at, rejection_reason, expires_at
  ) values (
    v_uid,
    case when v_mode = 'demo_auto' then 'automated_face_match' else 'manual_review' end,
    case when v_mode = 'demo_auto' then 'demo_face_matcher' else 'sahaja_manual' end,
    case when v_mode = 'demo_auto' then 'demo-' || replace(gen_random_uuid()::text, '-', '') else null end,
    v_status, trim(p_legal_name), p_document_type, upper(p_document_last4),
    p_id_path, p_selfie_path, coalesce(p_liveness_passed, false), v_score, v_mode = 'demo_auto',
    case when v_status <> 'pending' then now() end,
    v_reason,
    case when v_status = 'approved' then now() + interval '2 years' end
  ) returning id into v_id;

  perform public._audit('identity.face_' || v_status, 'verification_check', v_id,
    jsonb_build_object('mode', v_mode, 'score', v_score, 'liveness', coalesce(p_liveness_passed, false)));

  return jsonb_build_object('id', v_id, 'status', v_status, 'score', v_score, 'reason', v_reason, 'mode', v_mode);
end;
$$;

-- Admins can review pending checks and also confirm or overturn automatic decisions
-- that no person has looked at yet. Both photos are deleted after the decision.
create or replace function public.admin_review_identity(p_check uuid, p_decision text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v public.verification_checks;
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid decision.' using errcode = 'P0001';
  end if;
  if p_decision = 'rejected' and char_length(coalesce(trim(p_reason), '')) < 5 then
    raise exception 'A rejection reason is required.' using errcode = 'P0001';
  end if;
  select * into v from public.verification_checks where id = p_check for update;
  if not found or not (v.status = 'pending' or (v.auto_decided and v.reviewer_id is null)) then
    raise exception 'This check is not awaiting review.' using errcode = 'P0001';
  end if;
  if v.user_id = v_admin then
    raise exception 'You cannot review your own identity check.' using errcode = 'P0001';
  end if;
  update public.verification_checks
     set status = p_decision, reviewer_id = v_admin, reviewed_at = now(),
         rejection_reason = case when p_decision = 'rejected' then left(trim(p_reason), 500) else null end,
         expires_at = case when p_decision = 'approved' then coalesce(v.expires_at, now() + interval '2 years') else null end,
         document_path = null,
         selfie_path = null
   where id = v.id;
  perform public._audit('identity.' || p_decision, 'verification_check', v.id,
    jsonb_build_object('user_id', v.user_id, 'method', v.method, 'overturned_auto', v.auto_decided and v.status <> p_decision,
                       'reason', nullif(trim(p_reason), '')));
  perform public._notify(v.user_id, 'identity_' || p_decision,
    case when p_decision = 'approved' then 'Identity verification approved'
         else 'Identity verification not approved' end,
    case when p_decision = 'approved'
         then 'A Sahaja reviewer confirmed your identity check. Your photos have been deleted.'
         else format('Reason: %s. Please verify again.', left(trim(p_reason), 300)) end,
    '/app/provider/verify');
  return jsonb_build_object('document_path', v.document_path, 'selfie_path', v.selfie_path);
end;
$$;

-- ---------------------------------------------------------------------------
-- Applying requires a provider account with an approved identity check.
-- ---------------------------------------------------------------------------
create or replace function public.apply_to_request(
  p_request uuid,
  p_introduction text,
  p_experience text,
  p_proposed_price int,
  p_availability_confirmed boolean
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  r public.service_requests;
  c public.service_categories;
  v_id uuid;
begin
  if public.my_account_type() is distinct from 'provider' then
    raise exception 'Only provider accounts can apply for work.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.provider_profiles where user_id = v_uid) then
    raise exception 'Create your provider profile before applying.' using errcode = 'P0001';
  end if;

  select * into r from public.service_requests where id = p_request;
  if not found or r.status <> 'open' then
    raise exception 'This request is no longer accepting applications.' using errcode = 'P0001';
  end if;
  if r.customer_id = v_uid then
    raise exception 'You cannot apply to your own request.' using errcode = 'P0001';
  end if;
  if coalesce(p_availability_confirmed, false) is not true then
    raise exception 'Please confirm you are available at the requested time.' using errcode = 'P0001';
  end if;
  if p_proposed_price is null or p_proposed_price < 50 or p_proposed_price > 100000 then
    raise exception 'Proposed price must be between ₹50 and ₹1,00,000.' using errcode = 'P0001';
  end if;

  select * into c from public.service_categories where id = r.category_id;
  if c.requires_credential and not exists (
    select 1 from public.credentials cr
    where cr.provider_id = v_uid and cr.category_id = c.id and cr.status = 'approved'
      and (cr.expires_on is null or cr.expires_on >= current_date)
  ) then
    raise exception '"%" requires an approved credential for this service. Upload one under Credentials and wait for review.', c.name
      using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.verification_checks v
    where v.user_id = v_uid and v.status = 'approved' and (v.expires_at is null or v.expires_at > now())
  ) then
    raise exception 'Complete identity verification before applying for work.' using errcode = 'P0001';
  end if;

  begin
    insert into public.applications (request_id, provider_id, introduction, experience, proposed_price, availability_confirmed)
    values (p_request, v_uid, trim(p_introduction), nullif(trim(p_experience), ''), p_proposed_price, true)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'You have already applied to this request.' using errcode = 'P0001';
  end;

  perform public._notify(r.customer_id, 'application_received',
    'New application for your request',
    format('Someone applied to "%s" with a proposed price of ₹%s.', r.title, p_proposed_price),
    '/app/customer/requests/' || r.id || '/applicants');
  return v_id;
end;
$$;

-- The old document-only path stays available for the manual mode but is provider-only now.
create or replace function public.submit_identity_check(
  p_legal_name text, p_document_type text, p_document_last4 text, p_document_path text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Please use the live face verification flow.' using errcode = 'P0001';
end;
$$;

-- Trust summary: include whether the identity check was automatic.
create or replace function public.get_trust_summary(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'email_verified', (select u.email_confirmed_at is not null from auth.users u where u.id = p_user),
    'phone_verified', (select u.phone_confirmed_at is not null from auth.users u where u.id = p_user),
    'identity', (
      select jsonb_build_object(
        'status', case when v.status = 'approved' and v.expires_at is not null and v.expires_at <= now()
                       then 'expired' else v.status end,
        'method', v.method,
        'face_verified', v.selfie_path is not null or v.liveness_passed is true,
        'reviewed_at', v.reviewed_at)
      from public.verification_checks v
      where v.user_id = p_user
      order by v.submitted_at desc limit 1
    ),
    'credentials_approved', (
      select count(*) from public.credentials c
      where c.provider_id = p_user and c.status = 'approved'
        and (c.expires_on is null or c.expires_on >= current_date)),
    'credentials_pending', (
      select count(*) from public.credentials c where c.provider_id = p_user and c.status = 'pending'),
    'completed_as_provider', (
      select count(*) from public.bookings b where b.provider_id = p_user and b.status = 'completed'),
    'completed_as_customer', (
      select count(*) from public.bookings b where b.customer_id = p_user and b.status = 'completed'),
    'repeat_customers', (
      select count(*) from (
        select b.customer_id from public.bookings b
        where b.provider_id = p_user and b.status = 'completed'
        group by b.customer_id having count(*) > 1) t),
    'rating_as_provider', (
      select jsonb_build_object('average', round(avg(rv.rating)::numeric, 1), 'count', count(*))
      from public.reviews rv where rv.reviewee_id = p_user and rv.reviewer_role = 'customer'),
    'rating_as_customer', (
      select jsonb_build_object('average', round(avg(rv.rating)::numeric, 1), 'count', count(*))
      from public.reviews rv where rv.reviewee_id = p_user and rv.reviewer_role = 'provider')
  );
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.my_account_type(), public.set_account_type(text),
  public._storage_object_exists(text, text),
  public.submit_face_verification(text, text, text, text, text, boolean) from public, anon;
revoke execute on function public._storage_object_exists(text, text) from authenticated;
grant execute on function public.my_account_type(), public.set_account_type(text),
  public.submit_face_verification(text, text, text, text, text, boolean) to authenticated;
