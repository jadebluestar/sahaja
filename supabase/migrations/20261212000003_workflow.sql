-- Sahaja workflow: trusted server-side functions for every sensitive transition.
-- All functions are SECURITY DEFINER with an empty search_path and re-check
-- caller identity, ownership, account status and current state.

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------------
create or replace function public._notify(
  p_user uuid, p_type text, p_title text, p_body text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link);
$$;

create or replace function public._audit(
  p_action text, p_entity_type text, p_entity_id uuid, p_details jsonb default '{}'::jsonb
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_events (actor_id, action, entity_type, entity_id, details)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

create or replace function public._require_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_status = 'active') then
    raise exception 'Your account is suspended. Please contact Sahaja support.' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public._require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (
    select 1 from public.user_roles where user_id = v_uid and role = 'admin'
  ) then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public.haversine_km(
  lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision
) returns double precision
language sql
immutable
set search_path = ''
as $$
  select case
    when lat1 is null or lat2 is null or lng1 is null or lng2 is null then null
    else 2 * 6371 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2)
      + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
    ))
  end;
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile. Never reads a role from user metadata.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Requests
-- ---------------------------------------------------------------------------
create or replace function public.cancel_request(p_request uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  r public.service_requests;
  a record;
begin
  select * into r from public.service_requests where id = p_request for update;
  if not found or r.customer_id <> v_uid then
    raise exception 'Request not found.' using errcode = 'P0002';
  end if;
  if r.status not in ('draft', 'open') then
    raise exception 'This request has a booking. Cancel the booking instead.' using errcode = 'P0001';
  end if;

  update public.service_requests
     set status = 'cancelled', cancellation_reason = left(nullif(trim(p_reason), ''), 500)
   where id = p_request;

  for a in
    update public.applications
       set status = 'rejected', status_reason = 'request_cancelled'
     where request_id = p_request and status = 'pending'
    returning provider_id
  loop
    perform public._notify(a.provider_id, 'request_cancelled',
      'A request you applied to was cancelled',
      format('"%s" was cancelled by the customer.', r.title),
      '/app/provider/applications');
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Applications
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
  if c.requires_identity and not exists (
    select 1 from public.verification_checks v
    where v.user_id = v_uid and v.status = 'approved' and (v.expires_at is null or v.expires_at > now())
  ) then
    raise exception '"%" requires an approved identity check.', c.name using errcode = 'P0001';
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

create or replace function public.withdraw_application(p_application uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  a public.applications;
  r public.service_requests;
begin
  select * into a from public.applications where id = p_application for update;
  if not found or a.provider_id is distinct from v_uid then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  if a.status <> 'pending' then
    raise exception 'Only pending applications can be withdrawn.' using errcode = 'P0001';
  end if;
  update public.applications set status = 'withdrawn', status_reason = null where id = p_application;
  select * into r from public.service_requests where id = a.request_id;
  perform public._notify(r.customer_id, 'application_withdrawn',
    'An applicant withdrew', format('An application to "%s" was withdrawn.', r.title),
    '/app/customer/requests/' || r.id || '/applicants');
end;
$$;

-- Customer selects one applicant. Locks the request row so two selections cannot race.
create or replace function public.select_application(p_application uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  a public.applications;
  r public.service_requests;
  v_booking uuid;
  other record;
begin
  select * into a from public.applications where id = p_application;
  if not found then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  select * into r from public.service_requests where id = a.request_id for update;
  if r.customer_id <> v_uid then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  if r.status <> 'open' then
    raise exception 'A provider has already been selected for this request.' using errcode = 'P0001';
  end if;
  select * into a from public.applications where id = p_application for update;
  if a.status <> 'pending' then
    raise exception 'This application is no longer available.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = a.provider_id and account_status = 'active') then
    raise exception 'This provider is currently unavailable.' using errcode = 'P0001';
  end if;

  update public.applications set status = 'accepted', status_reason = null where id = a.id;
  update public.service_requests set status = 'assigned' where id = r.id;

  insert into public.bookings (request_id, application_id, customer_id, provider_id, agreed_price, is_demo)
  values (r.id, a.id, r.customer_id, a.provider_id, a.proposed_price, r.is_demo)
  returning id into v_booking;

  for other in
    update public.applications
       set status = 'rejected', status_reason = 'another_selected'
     where request_id = r.id and status = 'pending' and id <> a.id
    returning provider_id
  loop
    perform public._notify(other.provider_id, 'application_rejected',
      'Application not selected',
      format('The customer selected another provider for "%s".', r.title),
      '/app/provider/applications');
  end loop;

  perform public._notify(a.provider_id, 'application_accepted',
    'You were selected — please confirm the booking',
    format('You were selected for "%s" at ₹%s. Open the booking to confirm.', r.title, a.proposed_price),
    '/app/bookings/' || v_booking);
  perform public._notify(r.customer_id, 'booking_confirmed',
    'Booking created',
    format('Your booking for "%s" has been created. Payment is arranged directly with the provider.', r.title),
    '/app/bookings/' || v_booking);
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create or replace function public._lock_booking(p_booking uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or auth.uid() is null or auth.uid() not in (b.customer_id, b.provider_id) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  return b;
end;
$$;

create or replace function public.confirm_booking(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings := public._lock_booking(p_booking);
begin
  if b.provider_id <> v_uid then
    raise exception 'Only the selected provider can confirm this booking.' using errcode = '42501';
  end if;
  if b.status <> 'confirmed' or b.provider_confirmed_at is not null then
    raise exception 'This booking cannot be confirmed in its current state.' using errcode = 'P0001';
  end if;
  update public.bookings set provider_confirmed_at = now() where id = b.id;
  perform public._notify(b.customer_id, 'booking_provider_confirmed',
    'Provider confirmed your booking',
    'The provider has confirmed. On the day, give them your start code when they arrive.',
    '/app/bookings/' || b.id);
end;
$$;

-- Customer generates a 6-digit start code. Only a bcrypt hash is stored; the code is
-- returned once. Re-issuing revokes any earlier unused code.
create or replace function public.issue_start_code(p_booking uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings := public._lock_booking(p_booking);
  v_code text;
  v_expires timestamptz := now() + interval '12 hours';
begin
  if b.customer_id <> v_uid then
    raise exception 'Only the customer can generate a start code.' using errcode = '42501';
  end if;
  if b.status <> 'confirmed' then
    raise exception 'A start code can only be generated before work starts.' using errcode = 'P0001';
  end if;

  update public.booking_codes set revoked_at = now()
   where booking_id = b.id and purpose = 'start' and used_at is null and revoked_at is null;

  v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');

  insert into public.booking_codes (booking_id, purpose, code_hash, expires_at)
  values (b.id, 'start', extensions.crypt(v_code, extensions.gen_salt('bf', 8)), v_expires);

  return jsonb_build_object('code', v_code, 'expires_at', v_expires);
end;
$$;

-- Provider enters the code given by the customer. Returns a result object instead of
-- raising on a wrong code so that failed attempts are persisted (max 5 per code).
create or replace function public.start_booking(p_booking uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings := public._lock_booking(p_booking);
  c public.booking_codes;
  v_max int := 5;
begin
  if b.provider_id <> v_uid then
    raise exception 'Only the selected provider can start this booking.' using errcode = '42501';
  end if;
  if b.status <> 'confirmed' then
    raise exception 'This booking cannot be started in its current state.' using errcode = 'P0001';
  end if;
  if b.provider_confirmed_at is null then
    raise exception 'Confirm the booking before starting work.' using errcode = 'P0001';
  end if;

  select * into c from public.booking_codes
   where booking_id = b.id and purpose = 'start'
     and used_at is null and revoked_at is null and expires_at > now()
   order by created_at desc limit 1
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'No active start code. Ask the customer to generate one in their booking page.');
  end if;

  if p_code is null or p_code !~ '^[0-9]{6}$'
     or extensions.crypt(p_code, c.code_hash) <> c.code_hash then
    update public.booking_codes
       set failed_attempts = failed_attempts + 1,
           revoked_at = case when failed_attempts + 1 >= v_max then now() else null end
     where id = c.id;
    return jsonb_build_object('ok', false,
      'error', case when c.failed_attempts + 1 >= v_max
        then 'Too many incorrect attempts. The customer must generate a new code.'
        else 'Incorrect code. Please check with the customer.' end,
      'attempts_left', greatest(v_max - c.failed_attempts - 1, 0));
  end if;

  update public.booking_codes set used_at = now() where id = c.id;
  update public.bookings set status = 'in_progress', started_at = now() where id = b.id;
  update public.service_requests set status = 'in_progress' where id = b.request_id;
  perform public._notify(b.customer_id, 'booking_started',
    'Work has started', 'Your provider entered the start code and has begun the task.',
    '/app/bookings/' || b.id);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.request_completion(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings := public._lock_booking(p_booking);
begin
  if b.provider_id <> v_uid then
    raise exception 'Only the provider can mark the work as done.' using errcode = '42501';
  end if;
  if b.status <> 'in_progress' then
    raise exception 'Only work in progress can be marked as done.' using errcode = 'P0001';
  end if;
  update public.bookings set status = 'completion_pending', completion_requested_at = now() where id = b.id;
  perform public._notify(b.customer_id, 'booking_completion_requested',
    'Please confirm the work is complete',
    'Your provider marked the task as done. Confirm completion or raise an issue.',
    '/app/bookings/' || b.id);
end;
$$;

create or replace function public.confirm_completion(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings := public._lock_booking(p_booking);
begin
  if b.customer_id <> v_uid then
    raise exception 'Only the customer can confirm completion.' using errcode = '42501';
  end if;
  if b.status <> 'completion_pending' then
    raise exception 'The provider has not marked this work as done yet.' using errcode = 'P0001';
  end if;
  update public.bookings set status = 'completed', completed_at = now() where id = b.id;
  update public.service_requests set status = 'completed' where id = b.request_id;
  perform public._notify(b.provider_id, 'booking_completed',
    'Booking completed', 'The customer confirmed completion. You can now leave a review.',
    '/app/bookings/' || b.id);
end;
$$;

-- Cancel before work starts. Customer cancelling closes the request; provider
-- cancelling re-opens the request so the customer can choose someone else.
create or replace function public.cancel_booking(p_booking uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b public.bookings := public._lock_booking(p_booking);
  r public.service_requests;
  v_other uuid;
  a record;
begin
  if b.status <> 'confirmed' then
    raise exception 'Only bookings that have not started can be cancelled. Raise an issue instead.' using errcode = 'P0001';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Please give a reason for cancelling.' using errcode = 'P0001';
  end if;

  select * into r from public.service_requests where id = b.request_id for update;
  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid,
         cancellation_reason = left(trim(p_reason), 500)
   where id = b.id;
  update public.booking_codes set revoked_at = now()
   where booking_id = b.id and used_at is null and revoked_at is null;

  if v_uid = b.customer_id then
    v_other := b.provider_id;
    update public.service_requests set status = 'cancelled', cancellation_reason = left(trim(p_reason), 500)
     where id = r.id;
    update public.applications set status = 'rejected', status_reason = 'booking_cancelled'
     where id = b.application_id;
  else
    v_other := b.customer_id;
    update public.applications set status = 'withdrawn', status_reason = 'booking_cancelled'
     where id = b.application_id;
    -- Re-open: applicants who were only rejected because someone else was chosen become pending again.
    update public.service_requests set status = 'open' where id = r.id
      and r.preferred_date >= (now() at time zone 'Asia/Kolkata')::date;
    if not found then
      update public.service_requests set status = 'cancelled', cancellation_reason = 'Provider cancelled after the preferred date'
       where id = r.id;
    else
      for a in
        update public.applications set status = 'pending', status_reason = null
         where request_id = r.id and status = 'rejected' and status_reason = 'another_selected'
        returning provider_id
      loop
        perform public._notify(a.provider_id, 'application_reopened',
          'A request you applied to is open again',
          format('"%s" is open again and your application is back under consideration.', r.title),
          '/app/provider/applications');
      end loop;
    end if;
  end if;

  perform public._notify(v_other, 'booking_cancelled', 'Booking cancelled',
    format('The booking for "%s" was cancelled. Reason: %s', r.title, left(trim(p_reason), 200)),
    '/app/bookings/' || b.id);
end;
$$;

-- Either party can raise a dispute once work has started. Creates a report for admins.
create or replace function public.dispute_booking(p_booking uuid, p_details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b public.bookings := public._lock_booking(p_booking);
  v_other uuid;
begin
  if b.status not in ('in_progress', 'completion_pending') then
    raise exception 'Issues can be raised while work is in progress or awaiting confirmation. For other problems, file a report.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(trim(p_details), '')) < 10 then
    raise exception 'Please describe the issue (at least 10 characters).' using errcode = 'P0001';
  end if;
  v_other := case when v_uid = b.customer_id then b.provider_id else b.customer_id end;
  update public.bookings set status = 'disputed' where id = b.id;
  insert into public.reports (reporter_id, reported_user_id, booking_id, request_id, reason, details)
  values (v_uid, v_other, b.id, b.request_id, 'dispute', left(trim(p_details), 2000));
  perform public._notify(v_other, 'booking_disputed', 'An issue was raised on your booking',
    'The other party raised an issue. Sahaja support will review it.', '/app/bookings/' || b.id);
end;
$$;

-- Contact details are shared only between parties of a live booking, and only a
-- phone number that has been verified through Supabase Auth.
create or replace function public.get_booking_contact(p_booking uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  v_other uuid;
  v_phone text;
begin
  select * into b from public.bookings where id = p_booking;
  if not found or auth.uid() is null or auth.uid() not in (b.customer_id, b.provider_id) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status not in ('confirmed', 'in_progress', 'completion_pending') then
    return jsonb_build_object('available', false);
  end if;
  v_other := case when auth.uid() = b.customer_id then b.provider_id else b.customer_id end;
  select case when u.phone_confirmed_at is not null then u.phone end into v_phone
    from auth.users u where u.id = v_other;
  return jsonb_build_object('available', true, 'phone', v_phone);
end;
$$;

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
create or replace function public.submit_review(p_booking uuid, p_rating int, p_comment text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  b public.bookings;
  v_id uuid;
  v_reviewee uuid;
  v_role text;
begin
  select * into b from public.bookings where id = p_booking;
  if not found or v_uid not in (b.customer_id, b.provider_id) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status <> 'completed' then
    raise exception 'Reviews can be left after the booking is completed.' using errcode = 'P0001';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5.' using errcode = 'P0001';
  end if;
  if v_uid = b.customer_id then
    v_reviewee := b.provider_id; v_role := 'customer';
  else
    v_reviewee := b.customer_id; v_role := 'provider';
  end if;
  begin
    insert into public.reviews (booking_id, reviewer_id, reviewee_id, reviewer_role, rating, comment)
    values (b.id, v_uid, v_reviewee, v_role, p_rating, left(nullif(trim(p_comment), ''), 1000))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'You have already reviewed this booking.' using errcode = 'P0001';
  end;
  perform public._notify(v_reviewee, 'review_received', 'You received a review',
    format('You received a %s-star review.', p_rating), '/app/reviews');
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Identity verification (manual review path; third-party results arrive via a
-- server-side function using the service role).
-- ---------------------------------------------------------------------------
create or replace function public.submit_identity_check(
  p_legal_name text, p_document_type text, p_document_last4 text, p_document_path text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  v_id uuid;
begin
  if char_length(coalesce(trim(p_legal_name), '')) < 3 then
    raise exception 'Please enter your full legal name.' using errcode = 'P0001';
  end if;
  if p_document_type not in ('pan', 'voter_id', 'driving_licence', 'passport') then
    raise exception 'Unsupported document type.' using errcode = 'P0001';
  end if;
  if p_document_last4 !~ '^[A-Za-z0-9]{4}$' then
    raise exception 'Enter only the last 4 characters of the document number.' using errcode = 'P0001';
  end if;
  if p_document_path is null or p_document_path not like (v_uid::text || '/%') then
    raise exception 'Invalid document upload.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.verification_checks where user_id = v_uid and status = 'approved'
             and (expires_at is null or expires_at > now())) then
    raise exception 'Your identity check is already approved.' using errcode = 'P0001';
  end if;
  begin
    insert into public.verification_checks (user_id, method, provider, legal_name, document_type, document_last4, document_path)
    values (v_uid, 'manual_review', 'sahaja_manual', trim(p_legal_name), p_document_type, upper(p_document_last4), p_document_path)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'You already have an identity check awaiting review.' using errcode = 'P0001';
  end;
  return v_id;
end;
$$;

-- Trust summary shown on profiles. Every indicator is separate and specific.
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

-- Transparent provider search: explicit filters, sorted by approximate distance then name.
create or replace function public.search_providers(
  p_category uuid default null,
  p_query text default null,
  p_area text default null,
  p_max_km numeric default null,
  p_available_only boolean default false,
  p_day text default null
) returns table (
  user_id uuid,
  full_name text,
  avatar_path text,
  area text,
  is_demo boolean,
  headline text,
  experience_years int,
  service_radius_km int,
  available_days text[],
  is_accepting_work boolean,
  distance_km numeric,
  categories text[],
  skills text[],
  completed_count bigint,
  avg_rating numeric,
  review_count bigint,
  identity_approved boolean,
  approved_credentials bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with origin as (select l.lat, l.lng from public.localities l where l.name = p_area)
  select
    p.id, p.full_name, p.avatar_path, p.area, p.is_demo,
    pp.headline, pp.experience_years, pp.service_radius_km, pp.available_days, pp.is_accepting_work,
    round(public.haversine_km((select lat from origin), (select lng from origin), l.lat, l.lng)::numeric, 1),
    coalesce((select array_agg(distinct sc.name order by sc.name) from public.provider_services ps
              join public.service_categories sc on sc.id = ps.category_id where ps.provider_id = p.id), '{}'),
    coalesce((select array_agg(distinct s) from public.provider_services ps, unnest(ps.skills) s
              where ps.provider_id = p.id), '{}'),
    (select count(*) from public.bookings b where b.provider_id = p.id and b.status = 'completed'),
    (select round(avg(rv.rating)::numeric, 1) from public.reviews rv
      where rv.reviewee_id = p.id and rv.reviewer_role = 'customer'),
    (select count(*) from public.reviews rv where rv.reviewee_id = p.id and rv.reviewer_role = 'customer'),
    exists (select 1 from public.verification_checks v where v.user_id = p.id and v.status = 'approved'
            and (v.expires_at is null or v.expires_at > now())),
    (select count(*) from public.credentials c where c.provider_id = p.id and c.status = 'approved'
      and (c.expires_on is null or c.expires_on >= current_date))
  from public.provider_profiles pp
  join public.profiles p on p.id = pp.user_id
  left join public.localities l on l.name = p.area
  where auth.uid() is not null
    and p.account_status = 'active'
    and p.id <> auth.uid()
    and (p_category is null or exists (
      select 1 from public.provider_services ps
      join public.service_categories sc on sc.id = ps.category_id
      where ps.provider_id = p.id and (sc.id = p_category or sc.parent_id = p_category)))
    and (p_query is null or trim(p_query) = '' or
         p.full_name ilike '%' || trim(p_query) || '%' or
         pp.headline ilike '%' || trim(p_query) || '%' or
         exists (select 1 from public.provider_services ps, unnest(ps.skills) s
                 where ps.provider_id = p.id and s ilike '%' || trim(p_query) || '%'))
    and (not coalesce(p_available_only, false) or pp.is_accepting_work)
    and (p_day is null or p_day = any (pp.available_days))
    and (p_max_km is null or (select lat from origin) is null or
         public.haversine_km((select lat from origin), (select lng from origin), l.lat, l.lng) <= p_max_km)
  order by 11 asc nulls last, p.full_name asc
  limit 100;
$$;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles),
    'users_suspended', (select count(*) from public.profiles where account_status = 'suspended'),
    'providers_total', (select count(*) from public.provider_profiles),
    'customers_with_requests', (select count(distinct customer_id) from public.service_requests),
    'identity_pending', (select count(*) from public.verification_checks where status = 'pending'),
    'credentials_pending', (select count(*) from public.credentials where status = 'pending'),
    'reports_open', (select count(*) from public.reports where status in ('open', 'reviewing')),
    'requests_open', (select count(*) from public.service_requests where status = 'open'),
    'bookings', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                 from (select status, count(*) n from public.bookings group by status) t)
  );
end;
$$;

create or replace function public.admin_list_users(p_search text default null)
returns table (
  id uuid, full_name text, email text, area text, account_status text, is_demo boolean,
  is_admin boolean, is_provider boolean, email_confirmed boolean, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query
  select p.id, p.full_name, u.email::text, p.area, p.account_status, p.is_demo,
         exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
         exists (select 1 from public.provider_profiles pp where pp.user_id = p.id),
         u.email_confirmed_at is not null, p.created_at
  from public.profiles p join auth.users u on u.id = p.id
  where p_search is null or trim(p_search) = ''
     or p.full_name ilike '%' || trim(p_search) || '%'
     or u.email ilike '%' || trim(p_search) || '%'
  order by p.created_at desc
  limit 200;
end;
$$;

create or replace function public.admin_set_account_status(p_user uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
begin
  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid status.' using errcode = 'P0001';
  end if;
  if p_user = v_admin then
    raise exception 'You cannot change your own account status.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(trim(p_reason), '')) < 5 then
    raise exception 'Please record a reason (at least 5 characters).' using errcode = 'P0001';
  end if;
  update public.profiles set account_status = p_status where id = p_user;
  if not found then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;
  perform public._audit(case when p_status = 'suspended' then 'user.suspended' else 'user.reactivated' end,
    'profile', p_user, jsonb_build_object('reason', left(trim(p_reason), 500)));
end;
$$;

create or replace function public.admin_review_credential(p_credential uuid, p_decision text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  c public.credentials;
begin
  if p_decision not in ('approved', 'rejected', 'expired') then
    raise exception 'Invalid decision.' using errcode = 'P0001';
  end if;
  if p_decision = 'rejected' and char_length(coalesce(trim(p_reason), '')) < 5 then
    raise exception 'A rejection reason is required.' using errcode = 'P0001';
  end if;
  select * into c from public.credentials where id = p_credential for update;
  if not found then
    raise exception 'Credential not found.' using errcode = 'P0002';
  end if;
  if c.provider_id = v_admin then
    raise exception 'You cannot review your own credential.' using errcode = 'P0001';
  end if;
  update public.credentials
     set status = p_decision, reviewer_id = v_admin, reviewed_at = now(),
         rejection_reason = case when p_decision = 'rejected' then left(trim(p_reason), 500) else null end
   where id = c.id;
  perform public._audit('credential.' || p_decision, 'credential', c.id,
    jsonb_build_object('provider_id', c.provider_id, 'title', c.title, 'reason', nullif(trim(p_reason), '')));
  perform public._notify(c.provider_id, 'credential_' || p_decision,
    case p_decision when 'approved' then 'Credential approved'
                    when 'rejected' then 'Credential not approved'
                    else 'Credential marked as expired' end,
    case p_decision when 'rejected' then format('"%s" was not approved. Reason: %s', c.title, left(trim(p_reason), 300))
                    else format('"%s" was reviewed by Sahaja (manual document review).', c.title) end,
    '/app/provider/credentials');
end;
$$;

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
  if not found or v.status <> 'pending' then
    raise exception 'This check is not awaiting review.' using errcode = 'P0001';
  end if;
  if v.user_id = v_admin then
    raise exception 'You cannot review your own identity check.' using errcode = 'P0001';
  end if;
  update public.verification_checks
     set status = p_decision, reviewer_id = v_admin, reviewed_at = now(),
         rejection_reason = case when p_decision = 'rejected' then left(trim(p_reason), 500) else null end,
         expires_at = case when p_decision = 'approved' then now() + interval '2 years' else null end,
         document_path = null  -- the uploaded file is deleted by the reviewer client after this call
   where id = v.id;
  perform public._audit('identity.' || p_decision, 'verification_check', v.id,
    jsonb_build_object('user_id', v.user_id, 'method', v.method, 'reason', nullif(trim(p_reason), '')));
  perform public._notify(v.user_id, 'identity_' || p_decision,
    case when p_decision = 'approved' then 'Identity check approved (manual review)'
         else 'Identity check not approved' end,
    case when p_decision = 'approved'
         then 'A Sahaja reviewer manually checked your submitted document. Your uploaded file has been deleted.'
         else format('Reason: %s. You can submit again.', left(trim(p_reason), 300)) end,
    '/app/provider/credentials');
  return jsonb_build_object('document_path', v.document_path);
end;
$$;

create or replace function public.admin_update_report(p_report uuid, p_status text, p_notes text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  rp public.reports;
begin
  if p_status not in ('open', 'reviewing', 'resolved', 'dismissed') then
    raise exception 'Invalid status.' using errcode = 'P0001';
  end if;
  select * into rp from public.reports where id = p_report for update;
  if not found then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
  update public.reports
     set status = p_status, admin_notes = left(nullif(trim(p_notes), ''), 2000),
         resolved_by = case when p_status in ('resolved', 'dismissed') then v_admin else null end,
         resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end
   where id = rp.id;
  perform public._audit('report.' || p_status, 'report', rp.id,
    jsonb_build_object('reported_user_id', rp.reported_user_id));
  if p_status in ('resolved', 'dismissed') then
    perform public._notify(rp.reporter_id, 'report_' || p_status, 'Your report was reviewed',
      'A Sahaja administrator has reviewed your report.', '/app/settings');
  end if;
end;
$$;

-- Admins resolve a disputed booking as completed or cancelled.
create or replace function public.admin_resolve_booking(p_booking uuid, p_outcome text, p_notes text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  b public.bookings;
begin
  if p_outcome not in ('completed', 'cancelled') then
    raise exception 'Invalid outcome.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(trim(p_notes), '')) < 5 then
    raise exception 'Please record notes for this decision.' using errcode = 'P0001';
  end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.status <> 'disputed' then
    raise exception 'Only disputed bookings can be resolved here.' using errcode = 'P0001';
  end if;
  update public.bookings
     set status = p_outcome,
         completed_at = case when p_outcome = 'completed' then now() else completed_at end,
         cancelled_at = case when p_outcome = 'cancelled' then now() else cancelled_at end,
         cancelled_by = case when p_outcome = 'cancelled' then v_admin else cancelled_by end,
         cancellation_reason = case when p_outcome = 'cancelled' then left(trim(p_notes), 500) else cancellation_reason end
   where id = b.id;
  update public.service_requests set status = p_outcome where id = b.request_id;
  perform public._audit('booking.resolved_' || p_outcome, 'booking', b.id, jsonb_build_object('notes', left(trim(p_notes), 500)));
  perform public._notify(b.customer_id, 'booking_resolved', 'Your disputed booking was resolved',
    format('Sahaja support marked the booking as %s.', p_outcome), '/app/bookings/' || b.id);
  perform public._notify(b.provider_id, 'booking_resolved', 'Your disputed booking was resolved',
    format('Sahaja support marked the booking as %s.', p_outcome), '/app/bookings/' || b.id);
end;
$$;

-- Audit category changes (admins write categories directly under RLS).
create or replace function public.audit_category_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._audit('category.' || lower(tg_op), 'service_category',
    coalesce(new.id, old.id), jsonb_build_object('name', coalesce(new.name, old.name), 'is_active', coalesce(new.is_active, old.is_active)));
  return coalesce(new, old);
end;
$$;
create trigger service_categories_audit after insert or update or delete on public.service_categories
  for each row execute function public.audit_category_change();

-- ---------------------------------------------------------------------------
-- Email dispatch (service role only): atomically claim pending notification emails.
-- ---------------------------------------------------------------------------
create or replace function public.claim_pending_emails(p_limit int default 25)
returns table (id uuid, user_id uuid, type text, title text, body text, link text)
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
     set email_status = 'sending', email_attempts = n.email_attempts + 1
   where n.id in (
     select x.id from public.notifications x
      where x.email_status = 'pending' and x.created_at > now() - interval '2 days'
      order by x.created_at
      limit least(greatest(p_limit, 1), 100)
      for update skip locked)
  returning n.id, n.user_id, n.type, n.title, n.body, n.link;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: revoke from everyone, grant only what clients need.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_admin(), public.is_active_user(), public.is_request_party(uuid), public.owns_request(uuid),
  public.haversine_km(double precision, double precision, double precision, double precision),
  public.cancel_request(uuid, text),
  public.apply_to_request(uuid, text, text, int, boolean),
  public.withdraw_application(uuid),
  public.select_application(uuid),
  public.confirm_booking(uuid),
  public.issue_start_code(uuid),
  public.start_booking(uuid, text),
  public.request_completion(uuid),
  public.confirm_completion(uuid),
  public.cancel_booking(uuid, text),
  public.dispute_booking(uuid, text),
  public.get_booking_contact(uuid),
  public.submit_review(uuid, int, text),
  public.submit_identity_check(text, text, text, text),
  public.get_trust_summary(uuid),
  public.search_providers(uuid, text, text, numeric, boolean, text),
  public.admin_overview(),
  public.admin_list_users(text),
  public.admin_set_account_status(uuid, text, text),
  public.admin_review_credential(uuid, text, text),
  public.admin_review_identity(uuid, text, text),
  public.admin_update_report(uuid, text, text),
  public.admin_resolve_booking(uuid, text, text)
to authenticated;

grant execute on function public.claim_pending_emails(int) to service_role;
-- Category RLS for anonymous visitors references is_admin() (returns false for anon).
grant execute on function public.is_admin() to anon;

-- Trigger functions run as definer; no direct execution needed by clients.
-- Realtime for the in-app notification bell (RLS still applies).
alter publication supabase_realtime add table public.notifications;
