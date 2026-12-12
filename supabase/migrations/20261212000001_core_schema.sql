-- Sahaja core schema
-- All timestamps are timestamptz (stored in UTC). All primary keys are UUIDs except
-- for small reference tables keyed by natural names.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Utility: updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reference: localities (approximate locality centres, not exact addresses)
-- ---------------------------------------------------------------------------
create table public.localities (
  name text primary key check (char_length(name) between 2 and 80),
  city text not null default 'Belagavi',
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  sort_order int not null default 0
);

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user; created by trigger, never by the browser)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  area text references public.localities (name) on update cascade on delete set null,
  bio text check (char_length(bio) <= 1000),
  avatar_path text check (char_length(avatar_path) <= 300),
  active_mode text not null default 'customer' check (active_mode in ('customer', 'provider')),
  onboarded boolean not null default false,
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Privileged roles. Only 'admin' exists; customer/provider are modes, not roles.
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin')),
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- ---------------------------------------------------------------------------
-- Service categories (data-driven, two levels: group -> service)
-- ---------------------------------------------------------------------------
create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  parent_id uuid references public.service_categories (id) on delete restrict,
  description text check (char_length(description) <= 500),
  icon text check (char_length(icon) <= 40),
  risk_level text not null default 'standard' check (risk_level in ('standard', 'elevated', 'regulated')),
  requires_credential boolean not null default false,
  requires_identity boolean not null default false,
  credential_hint text check (char_length(credential_hint) <= 300),
  safety_note text check (char_length(safety_note) <= 500),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index service_categories_parent_idx on public.service_categories (parent_id);
create trigger service_categories_updated_at before update on public.service_categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Provider profile and services
-- ---------------------------------------------------------------------------
create table public.provider_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  headline text not null check (char_length(headline) between 3 and 120),
  about text check (char_length(about) <= 1500),
  experience_years int not null default 0 check (experience_years between 0 and 60),
  service_radius_km int not null default 5 check (service_radius_km between 1 and 30),
  available_days text[] not null default '{}'
    check (available_days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
  available_from time,
  available_until time,
  is_accepting_work boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger provider_profiles_updated_at before update on public.provider_profiles
  for each row execute function public.set_updated_at();

create table public.provider_services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  category_id uuid not null references public.service_categories (id) on delete restrict,
  description text check (char_length(description) <= 600),
  skills text[] not null default '{}' check (cardinality(skills) <= 15),
  rate_hint int check (rate_hint between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, category_id)
);
create index provider_services_category_idx on public.provider_services (category_id);
create trigger provider_services_updated_at before update on public.provider_services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Verification
-- ---------------------------------------------------------------------------
-- Skill / qualification credentials (Level 3). Reviewed per document, per category.
create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid references public.service_categories (id) on delete set null,
  title text not null check (char_length(title) between 3 and 120),
  credential_type text not null
    check (credential_type in ('certificate', 'training', 'trade_credential', 'licence', 'work_sample')),
  issuer text check (char_length(issuer) <= 120),
  issued_on date,
  expires_on date,
  file_path text not null check (char_length(file_path) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text check (char_length(rejection_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_on is null or issued_on is null or expires_on >= issued_on)
);
create index credentials_provider_idx on public.credentials (provider_id);
create index credentials_status_idx on public.credentials (status);
create trigger credentials_updated_at before update on public.credentials
  for each row execute function public.set_updated_at();

-- Identity checks (Level 2). Stores outcome + reference only. Never Aadhaar numbers/images.
create table public.verification_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  check_type text not null default 'identity' check (check_type in ('identity')),
  method text not null check (method in ('manual_review', 'third_party')),
  provider text not null check (char_length(provider) <= 60),
  provider_reference text check (char_length(provider_reference) <= 200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  legal_name text check (char_length(legal_name) <= 120),
  document_type text check (document_type in ('pan', 'voter_id', 'driving_licence', 'passport')),
  document_last4 text check (document_last4 ~ '^[A-Za-z0-9]{4}$'),
  document_path text check (char_length(document_path) <= 300),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references public.profiles (id) on delete set null,
  rejection_reason text check (char_length(rejection_reason) <= 500),
  expires_at timestamptz
);
create index verification_checks_user_idx on public.verification_checks (user_id);
create index verification_checks_status_idx on public.verification_checks (status);
create unique index verification_checks_one_pending
  on public.verification_checks (user_id, check_type) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Requests, applications, bookings
-- ---------------------------------------------------------------------------
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.service_categories (id) on delete restrict,
  title text not null check (char_length(title) between 5 and 120),
  description text not null check (char_length(description) between 20 and 2000),
  required_skills text[] not null default '{}' check (cardinality(required_skills) <= 10),
  area text not null references public.localities (name) on update cascade,
  preferred_date date not null,
  start_time time not null,
  duration_hours numeric(4, 1) not null check (duration_hours > 0 and duration_hours <= 12),
  budget_amount int not null check (budget_amount between 50 and 100000),
  budget_type text not null default 'fixed' check (budget_type in ('fixed', 'hourly')),
  instructions text check (char_length(instructions) <= 1000),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 4),
  status text not null default 'draft'
    check (status in ('draft', 'open', 'assigned', 'in_progress', 'completed', 'cancelled')),
  cancellation_reason text check (char_length(cancellation_reason) <= 500),
  is_demo boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_requests_status_idx on public.service_requests (status, preferred_date);
create index service_requests_customer_idx on public.service_requests (customer_id);
create index service_requests_category_idx on public.service_requests (category_id);
create trigger service_requests_updated_at before update on public.service_requests
  for each row execute function public.set_updated_at();

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  provider_id uuid not null references public.profiles (id) on delete cascade,
  introduction text not null check (char_length(introduction) between 10 and 600),
  experience text check (char_length(experience) <= 600),
  proposed_price int not null check (proposed_price between 50 and 100000),
  availability_confirmed boolean not null check (availability_confirmed),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  status_reason text check (status_reason in ('another_selected', 'request_cancelled', 'booking_cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, provider_id)
);
create index applications_provider_idx on public.applications (provider_id);
create trigger applications_updated_at before update on public.applications
  for each row execute function public.set_updated_at();

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  application_id uuid not null unique references public.applications (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid not null references public.profiles (id) on delete cascade,
  agreed_price int not null check (agreed_price between 50 and 100000),
  -- Payment is arranged directly between the parties during the pilot.
  payment_method text not null default 'direct' check (payment_method in ('direct')),
  status text not null default 'confirmed'
    check (status in ('confirmed', 'in_progress', 'completion_pending', 'completed', 'cancelled', 'disputed')),
  provider_confirmed_at timestamptz,
  started_at timestamptz,
  completion_requested_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancellation_reason text check (char_length(cancellation_reason) <= 500),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (customer_id <> provider_id)
);
-- Only one live booking per request: prevents two providers being selected.
create unique index bookings_one_active_per_request
  on public.bookings (request_id) where status <> 'cancelled';
create index bookings_customer_idx on public.bookings (customer_id, status);
create index bookings_provider_idx on public.bookings (provider_id, status);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- Start codes: only a bcrypt hash is stored. No client role can read this table.
create table public.booking_codes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  purpose text not null default 'start' check (purpose in ('start')),
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  failed_attempts int not null default 0,
  created_at timestamptz not null default now()
);
create index booking_codes_booking_idx on public.booking_codes (booking_id, purpose);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  reviewer_role text not null check (reviewer_role in ('customer', 'provider')),
  rating int not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (booking_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id);

-- ---------------------------------------------------------------------------
-- Notifications, reports, audit
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (char_length(type) <= 60),
  title text not null check (char_length(title) <= 160),
  body text check (char_length(body) <= 1000),
  link text check (link ~ '^/'),
  read_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  email_attempts int not null default 0,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_email_idx on public.notifications (email_status, created_at) where email_status = 'pending';

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid references public.profiles (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete set null,
  request_id uuid references public.service_requests (id) on delete set null,
  reason text not null check (reason in ('safety', 'fraud', 'harassment', 'no_show', 'inappropriate', 'dispute', 'other')),
  details text not null check (char_length(details) between 10 and 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text check (char_length(admin_notes) <= 2000),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reported_user_id is distinct from reporter_id)
);
create index reports_status_idx on public.reports (status, created_at desc);
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  entity_type text not null check (char_length(entity_type) <= 60),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_created_idx on public.audit_events (created_at desc);
