-- Cloud prototype (branch cloud-prototype, local only; docs/plans/ACCOUNTS_AND_ACCESS.md section 11).
-- The user's decision of 29 November 2026: accounts sign in with a real email (private: sign-in, verification and
-- password reset only, never shown or exported) and show an explorer name. Supabase Auth keeps the email and the
-- password's bcrypt hash in the auth schema and sends the verification and reset emails (locally, Mailpit catches
-- them); verification and reset tokens never touch our tables. Everything else is as before: the cap, the name
-- rules, unique names, players reading only their own rows, every write through the checked functions.

-- ---------------------------------------------------------------- sign-up: an email and an explorer name
create or replace function public.on_new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  explorer text := upper(coalesce(new.raw_user_meta_data ->> 'explorer_name', ''));
begin
  perform pg_advisory_xact_lock(hashtext('kepler.sign-up'));   -- one sign-up at a time, so the cap holds
  if (select count(*) from public.profiles) >= (select max_accounts from public.limits) then
    raise exception 'The star map is full for now: no new accounts.' using errcode = 'P0001';
  end if;
  if explorer !~ '^[A-Z0-9][A-Z0-9-]{1,18}[A-Z0-9]$' then
    raise exception 'Explorer names are 3 to 20 letters, digits or dashes.' using errcode = 'P0001';
  end if;
  if coalesce(new.email, '') !~ '^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$' or length(new.email) > 254 then
    raise exception 'Sign up with an email address.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where explorer_name = explorer) then
    raise exception 'That explorer name is taken.' using errcode = 'P0001';
  end if;
  insert into public.profiles (user_id, explorer_name) values (new.id, explorer);
  insert into public.preferences (user_id) values (new.id);
  insert into public.progress (user_id, updated_at) values (new.id, now() - interval '1 hour');   -- first save at once
  return new;
end $$;

-- ---------------------------------------------------------------- identity: emails may change (Supabase confirms
-- the change at both addresses, auth.email.double_confirm_changes); a phone is never added
create or replace function public.keep_explorer_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where user_id = new.id) then return new; end if;   -- being created or deleted
  if new.phone is distinct from old.phone or coalesce(new.phone_change, '') <> coalesce(old.phone_change, '') then
    raise exception 'Explorer accounts have no phone.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- plausibility: no find from the future
-- The game runs in the browser, so the server cannot see play; it can refuse what is impossible. A find dated
-- more than a day ahead (time zones) is skipped, as unknown ids already are (skip_unknown_finds).
create function public.skip_future_finds() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.found_on > current_date + 1 then return null; end if;
  return new;
end $$;
revoke execute on function public.skip_future_finds() from public, anon, authenticated;
create trigger skip_future_finds before insert or update on public.finds
  for each row execute function public.skip_future_finds();
