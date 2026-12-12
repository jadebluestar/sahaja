-- Grant Sahaja administrator access to an EXISTING, email-confirmed account.
-- Run in the Supabase Dashboard -> SQL Editor (runs as the postgres role), or with psql
-- against the database. There is deliberately no way to do this from the web app.
--
-- 1. The person signs up normally in the app and confirms their email.
-- 2. Replace the email below and run this script.

do $$
declare
  v_email text := 'admin@your-domain.example';   -- <-- change me
  v_user uuid;
begin
  select id into v_user from auth.users where email = v_email and email_confirmed_at is not null;
  if v_user is null then
    raise exception 'No confirmed account found for %', v_email;
  end if;
  insert into public.user_roles (user_id, role) values (v_user, 'admin') on conflict do nothing;
  insert into public.audit_events (actor_id, action, entity_type, entity_id, details)
  values (null, 'admin.granted', 'profile', v_user, jsonb_build_object('via', 'sql'));
  raise notice 'Granted admin to % (%)', v_email, v_user;
end $$;

-- To revoke:
-- delete from public.user_roles where role = 'admin'
--   and user_id = (select id from auth.users where email = 'admin@your-domain.example');
