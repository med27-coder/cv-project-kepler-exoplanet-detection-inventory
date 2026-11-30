-- Cloud prototype (branch cloud-prototype, local only; docs/plans/ACCOUNTS_AND_ACCESS.md sections 12 and 13).
-- The player's rights from the draft Privacy Notice (docs/legal/PRIVACY.md): see everything held about them
-- (my_data), and a record of which Terms and Privacy Notice
-- they accepted and when (asked again when the version changes).

-- ---------------------------------------------------------------- the agreement record
create function public.current_terms() returns text
language sql immutable set search_path = '' as $$ select '1.2' $$;   -- Terms of Use 1.2 with Privacy Notice 1.0

alter table public.profiles
  add column terms_version text check (terms_version ~ '^\d+\.\d+$'),
  add column terms_at      timestamptz;

-- Sign-up must carry the current version (the form's checkbox): the trigger checks it and records it.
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

-- Accepting a new version later (the page asks when load_progress says terms_ok is false).
create function public.accept_terms(version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if version is distinct from public.current_terms() then
    raise exception 'Those are not the current Terms.' using errcode = 'P0001';
  end if;
  update public.profiles set terms_version = version, terms_at = now() where user_id = auth.uid();
end $$;
revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- ---------------------------------------------------------------- the right of access: everything held, as JSON
-- The player's own email is included here (it is their data), and only here: never in the game's exports.
create function public.my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'about', 'Everything the Kepler Star Map holds about your account (Privacy Notice, section 5).',
    'account', (select jsonb_build_object('email', u.email, 'email_verified_at', u.email_confirmed_at,
                                          'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at)
                from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'user_id' from public.profiles p where p.user_id = me),
    'preferences', (select to_jsonb(s) - 'user_id' from public.preferences s where s.user_id = me),
    'progress', (select to_jsonb(g) - 'user_id' from public.progress g where g.user_id = me),
    'finds', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'id', f.item_id, 'found_on', f.found_on)
                                        order by f.kind, f.item_id)
                       from public.finds f where f.user_id = me), '[]'::jsonb));
end $$;
revoke execute on function public.my_data() from public, anon;
grant execute on function public.my_data() to authenticated;

-- The right to erasure is delete_my_account() (20261117000000_accounts.sql): at once, everything cascades.
-- The page asks the player to type their explorer name first.

-- ---------------------------------------------------------------- load_progress tells the page when to ask again
create or replace function public.load_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(p.data, '{}') || jsonb_build_object(
      'explorer', pr.explorer_name, 'role', pr.role, 'emblem', pr.emblem, 'updatedAt', p.updated_at,
      'termsOk', pr.terms_version is not distinct from public.current_terms(),
      'eggs', coalesce((select jsonb_object_agg(item_id, found_on) from public.finds f
                        where f.user_id = pr.user_id and kind = 'egg'), '{}'),
      'ach',  coalesce((select jsonb_object_agg(item_id, found_on) from public.finds f
                        where f.user_id = pr.user_id and kind = 'ach'), '{}'),
      'toasts', pf.toasts, 'sound', pf.sound, 'soundChoice', pf.sound_choice, 'backdrop', pf.backdrop,
      'model', pf.model, 'outfit', pf.outfit)
  from public.profiles pr
  join public.preferences pf using (user_id)
  join public.progress p using (user_id)
  where pr.user_id = auth.uid()
$$;
