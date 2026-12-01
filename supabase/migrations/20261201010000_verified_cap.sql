-- A-02 (the cloud audit, 1 December 2026): bots must not be able to fill the star map with unverified sign-ups.
-- - The account cap (limits.max_accounts) counts verified accounts only.
-- - Accounts still waiting for their email link have a cap of their own (limits.max_unverified), so the total stays
--   bounded and a flood of fake sign-ups cannot lock real players out for long.
-- - purge_unverified() (the owner's script, or a schedule) removes accounts never verified after 48 hours.
-- CAPTCHA on sign-up is turned on in the Auth settings of the cloud project (docs/plans/CLOUD_DEPLOY.md).

alter table public.limits add column max_unverified integer not null default 100 check (max_unverified > 0);

create or replace function public.on_new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  explorer text := upper(coalesce(new.raw_user_meta_data ->> 'explorer_name', ''));
begin
  perform pg_advisory_xact_lock(hashtext('kepler.sign-up'));   -- one sign-up at a time, so the caps hold
  if (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
      where u.email_confirmed_at is not null) >= (select max_accounts from public.limits) then
    raise exception 'The star map is full for now: no new accounts.' using errcode = 'P0001';
  end if;
  if new.email_confirmed_at is null
     and (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
          where u.email_confirmed_at is null) >= (select max_unverified from public.limits) then
    raise exception 'Too many sign-ups are waiting for their email link. Please try again later.' using errcode = 'P0001';
  end if;
  if explorer !~ '^[A-Z0-9][A-Z0-9-]{1,18}[A-Z0-9]$' then
    raise exception 'Explorer names are 3 to 20 letters, digits or dashes.' using errcode = 'P0001';
  end if;
  if coalesce(new.email, '') !~ '^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$' or length(new.email) > 254 then
    raise exception 'Sign up with an email address.' using errcode = 'P0001';
  end if;
  if coalesce(new.raw_user_meta_data ->> 'terms_version', '') is distinct from public.current_terms() then
    raise exception 'Please accept the Terms of Use and the Privacy Notice.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where explorer_name = explorer) then
    raise exception 'That explorer name is taken.' using errcode = 'P0001';
  end if;
  insert into public.profiles (user_id, explorer_name, terms_version, terms_at)
    values (new.id, explorer, public.current_terms(), now());
  insert into public.preferences (user_id) values (new.id);
  insert into public.progress (user_id, updated_at) values (new.id, now() - interval '1 hour');   -- first save at once
  return new;
end $$;

-- Accounts never verified are removed after a while (their names become free again). Owner only; logged.
create function public.purge_unverified(older_than interval default interval '48 hours') returns integer
language plpgsql security definer set search_path = '' as $$
declare
  removed integer;
begin
  delete from auth.users u
    where u.email_confirmed_at is null and u.created_at < now() - older_than
      and exists (select 1 from public.profiles p where p.user_id = u.id);
  get diagnostics removed = row_count;
  insert into public.audit_log (action, target, result) values ('purge unverified', null, removed || ' removed');
  return removed;
end $$;
revoke execute on function public.purge_unverified(interval) from public, anon, authenticated;
grant execute on function public.purge_unverified(interval) to service_role;
