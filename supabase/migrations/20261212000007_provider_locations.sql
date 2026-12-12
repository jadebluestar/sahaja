-- Approximate provider locations and straight-line distance.
--
--  * Each provider profile can have ONE approximate work location (rounded to 3 decimal places,
--    roughly 100 m). It is readable only by the provider themselves; everyone else only ever
--    receives a distance computed on the server.
--  * Customers' coordinates are never stored: they are passed to the search function for a
--    single query (rounded to 3 decimals there too) and discarded.
--  * Distances are straight-line (Haversine) and are always labelled approximate in the UI.
--    If a provider has no location, the centre of their locality is used and labelled as such;
--    if neither exists, no distance is returned.

create table public.provider_locations (
  provider_id uuid primary key references public.provider_profiles (user_id) on delete cascade,
  approx_lat double precision not null check (approx_lat between 6 and 37.5),   -- India bounding box
  approx_lng double precision not null check (approx_lng between 68 and 97.5),
  source text not null check (source in ('device', 'area', 'demo')),
  updated_at timestamptz not null default now()
);

alter table public.provider_locations enable row level security;
revoke all on public.provider_locations from anon, authenticated;
grant select on public.provider_locations to authenticated;

create policy "providers read own location" on public.provider_locations
  for select to authenticated using (provider_id = (select auth.uid()));

-- Provider sets their own approximate location (from the device, or the centre of their area).
create or replace function public.set_my_provider_location(p_lat double precision, p_lng double precision, p_source text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
begin
  if not exists (select 1 from public.provider_profiles where user_id = v_uid) then
    raise exception 'Create your provider profile first.' using errcode = 'P0001';
  end if;
  if p_source not in ('device', 'area') then
    raise exception 'Invalid location source.' using errcode = 'P0001';
  end if;
  if p_lat is null or p_lng is null or p_lat not between 6 and 37.5 or p_lng not between 68 and 97.5 then
    raise exception 'That location is outside the area Sahaja serves.' using errcode = 'P0001';
  end if;
  insert into public.provider_locations (provider_id, approx_lat, approx_lng, source, updated_at)
  values (v_uid, round(p_lat::numeric, 3), round(p_lng::numeric, 3), p_source, now())
  on conflict (provider_id) do update
    set approx_lat = excluded.approx_lat, approx_lng = excluded.approx_lng, source = excluded.source, updated_at = now();
end;
$$;

create or replace function public.clear_my_provider_location()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.provider_locations where provider_id = (select auth.uid());
$$;

-- Distance from an origin (customer's rounded coordinates, or a locality centre) to one provider.
create or replace function public.provider_distance(
  p_provider uuid, p_lat double precision default null, p_lng double precision default null, p_area text default null
) returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with origin as (
    select
      case when p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lat::numeric, 3)::float8 else l.lat end as lat,
      case when p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lng::numeric, 3)::float8 else l.lng end as lng
    from (select 1) one
    left join public.localities l on l.name = p_area
  ),
  target as (
    select coalesce(loc.approx_lat, l.lat) as lat, coalesce(loc.approx_lng, l.lng) as lng,
           case when loc.provider_id is not null then 'location' when l.name is not null then 'area' end as basis
    from public.profiles p
    left join public.provider_locations loc on loc.provider_id = p.id
    left join public.localities l on l.name = p.area
    where p.id = p_provider
  )
  select case
    when auth.uid() is null then null
    else jsonb_build_object(
      'km', round(public.haversine_km(o.lat, o.lng, t.lat, t.lng)::numeric, 1),
      'basis', case when public.haversine_km(o.lat, o.lng, t.lat, t.lng) is null then null else t.basis end)
    end
  from origin o, target t;
$$;

-- Provider search, now with an optional customer origin and an explicit sort.
drop function if exists public.search_providers(uuid, text, text, numeric, boolean, text);

create function public.search_providers(
  p_category uuid default null,
  p_query text default null,
  p_area text default null,
  p_max_km numeric default null,
  p_available_only boolean default false,
  p_day text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_sort text default 'distance'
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
  distance_basis text,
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
  with origin as (
    select
      case when p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lat::numeric, 3)::float8 else l.lat end as lat,
      case when p_lat between -90 and 90 and p_lng between -180 and 180 then round(p_lng::numeric, 3)::float8 else l.lng end as lng
    from (select 1) one
    left join public.localities l on l.name = p_area
  ),
  base as (
    select
      p.id, p.full_name, p.avatar_path, p.area, p.is_demo,
      pp.headline, pp.experience_years, pp.service_radius_km, pp.available_days, pp.is_accepting_work,
      coalesce(loc.approx_lat, l.lat) as plat,
      coalesce(loc.approx_lng, l.lng) as plng,
      case when loc.provider_id is not null then 'location' when l.name is not null then 'area' end as basis
    from public.provider_profiles pp
    join public.profiles p on p.id = pp.user_id
    left join public.provider_locations loc on loc.provider_id = pp.user_id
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
  ),
  measured as (
    select b.*, round(public.haversine_km(o.lat, o.lng, b.plat, b.plng)::numeric, 1) as dist, o.lat is not null as has_origin
    from base b cross join origin o
  )
  select
    m.id, m.full_name, m.avatar_path, m.area, m.is_demo,
    m.headline, m.experience_years, m.service_radius_km, m.available_days, m.is_accepting_work,
    m.dist,
    case when m.dist is null then null else m.basis end,
    coalesce((select array_agg(distinct sc.name order by sc.name) from public.provider_services ps
              join public.service_categories sc on sc.id = ps.category_id where ps.provider_id = m.id), '{}'),
    coalesce((select array_agg(distinct s) from public.provider_services ps, unnest(ps.skills) s
              where ps.provider_id = m.id), '{}'),
    (select count(*) from public.bookings b where b.provider_id = m.id and b.status = 'completed'),
    (select round(avg(rv.rating)::numeric, 1) from public.reviews rv
      where rv.reviewee_id = m.id and rv.reviewer_role = 'customer'),
    (select count(*) from public.reviews rv where rv.reviewee_id = m.id and rv.reviewer_role = 'customer'),
    exists (select 1 from public.verification_checks v where v.user_id = m.id and v.status = 'approved'
            and (v.expires_at is null or v.expires_at > now())),
    (select count(*) from public.credentials c where c.provider_id = m.id and c.status = 'approved'
      and (c.expires_on is null or c.expires_on >= current_date))
  from measured m
  where p_max_km is null or not m.has_origin or m.dist <= p_max_km
  order by case when p_sort = 'name' then null else m.dist end asc nulls last, m.full_name asc
  limit 100;
$$;

revoke execute on function public.set_my_provider_location(double precision, double precision, text),
  public.clear_my_provider_location(),
  public.provider_distance(uuid, double precision, double precision, text),
  public.search_providers(uuid, text, text, numeric, boolean, text, double precision, double precision, text)
  from public, anon;
grant execute on function public.set_my_provider_location(double precision, double precision, text),
  public.clear_my_provider_location(),
  public.provider_distance(uuid, double precision, double precision, text),
  public.search_providers(uuid, text, text, numeric, boolean, text, double precision, double precision, text)
  to authenticated;
