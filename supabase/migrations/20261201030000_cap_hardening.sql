-- A-02, second pass (the security review of 20261201010000_verified_cap.sql):
-- 1. The cap is hard again: confirming an email is refused once max_accounts accounts are verified, so accounts
--    waiting for their link can no longer push the total past the cap.
-- 2. No long lockout: unverified sign-ups are limited per hour (limits.max_unverified_per_hour), not in total, and every
--    sign-up first removes accounts left unverified for 48 hours, so a flood of fake sign-ups blocks new players for an
--    hour at most. CAPTCHA (the cloud project's Auth settings) is still required before real players.

alter table public.limits rename column max_unverified to max_unverified_per_hour;
alter table public.limits alter column max_unverified_per_hour set default 30;
update public.limits set max_unverified_per_hour = 30;

create or replace function public.on_new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  explorer text := upper(coalesce(new.raw_user_meta_data ->> 'explorer_name', ''));
begin
  perform pg_advisory_xact_lock(hashtext('kepler.sign-up'));   -- one sign-up (or confirmation) at a time, so the caps hold
  delete from auth.users u   -- accounts never verified in 48 hours make room
    where u.email_confirmed_at is null and u.created_at < now() - interval '48 hours'
      and exists (select 1 from public.profiles p where p.user_id = u.id);
  if (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
      where u.email_confirmed_at is not null) >= (select max_accounts from public.limits) then
    raise exception 'The star map is full for now: no new accounts.' using errcode = 'P0001';
  end if;
  if new.email_confirmed_at is null
     and (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
          where u.email_confirmed_at is null and u.created_at > now() - interval '1 hour')
         >= (select max_unverified_per_hour from public.limits) then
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

-- Verifying an email is when an account starts to count: refused once the star map is full.
create function public.cap_on_confirm() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null
     and exists (select 1 from public.profiles where user_id = new.id) then
    perform pg_advisory_xact_lock(hashtext('kepler.sign-up'));
    if (select count(*) from public.profiles p join auth.users u on u.id = p.user_id
        where u.email_confirmed_at is not null) >= (select max_accounts from public.limits) then
      raise exception 'The star map is full for now: no new accounts.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.cap_on_confirm() from public, anon, authenticated;
create trigger cap_on_confirm before update of email_confirmed_at on auth.users
  for each row execute function public.cap_on_confirm();
