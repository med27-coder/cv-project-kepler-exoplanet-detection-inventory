-- Tours, the daily expedition and the moon pages opened (v1.9.9.3 tours, v1.9.9.9.7 onward the moons): saved in the
-- browser since they shipped, but save_progress kept only the keys it knew, so an account would drop them. They join
-- the list here, each checked, outside and in, with the page's own limits (mergeProgress, 48-gallery.js):
--   tours        at most 40, each {s: a date, d: a date or '', v: at most 100 names under 60 characters}
--   expedition   {date: a date, v: at most 20 names under 60 characters}, both required; or the page's starting
--                value {date: '', v: []}, which every new player has
--   expeditions  at most 400 dates
--   moons        at most 40 names, letters only (the same pattern as 48-gallery.js; tests/test_solar_system.py checks
--                both and that every moon with a page fits it)
-- Each value's type is checked on its own before anything looks inside it, so a wrong type always gets the same
-- refusal, never a raw jsonb error. Dates must be real days (2026-99-99 is refused), written in ASCII digits.

create or replace function public.progress_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['systems', 'seen', 'viewed', 'finalEmblem', 'whiteHole', 'calls', 'notified', 'showcase', 'levels',
               'toured', 'daily', 'lastExport', 'lastStars', 'outfits', 'astroVisits', 'astroLastRoll', 'astroDry',
               'astroDays', 'comets', 'asteroids', 'ufos', 'meteors', 'favoriteWorld', 'motto',
               'tours', 'expedition', 'expeditions', 'moons']
$$;

-- A real day written YYYY-MM-DD, built from its three numbers (make_date does not depend on the session's DateStyle).
-- Only a day that does not exist counts as false; any other error (a timeout, say) is raised as it is.
create function public.is_day(v text) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if v is null or v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return false;
  end if;
  perform make_date(substr(v, 1, 4)::int, substr(v, 6, 2)::int, substr(v, 9, 2)::int);
  return true;
exception when datetime_field_overflow or invalid_datetime_format then
  return false;
end $$;

-- A list of at most `most` strings, each shorter than 60 characters (the names a tour or an expedition visited).
create function public.is_name_list(v jsonb, most int) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if v is null or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > most then
    return false;
  end if;
  return not exists (select 1 from jsonb_array_elements(v) e
                     where jsonb_typeof(e) <> 'string' or length(e #>> '{}') >= 60);
end $$;

-- Whether one journey key's value keeps the rules above. Each type is checked before anything looks inside it (a
-- separate step: SQL does not promise to evaluate `or` left to right).
create function public.journey_ok(k text, t jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if k = 'tours' then
    if jsonb_typeof(t) <> 'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(t)) > 40 then return false; end if;
    return not exists (select 1 from jsonb_each(t) e
                       where e.key !~ '^[A-Za-z0-9_-]{1,40}$'
                          or jsonb_typeof(e.value) <> 'object'
                          or jsonb_typeof(e.value -> 's') is distinct from 'string'
                          or not public.is_day(e.value ->> 's')
                          or (e.value ? 'd' and (jsonb_typeof(e.value -> 'd') <> 'string'
                                                 or ((e.value ->> 'd') <> '' and not public.is_day(e.value ->> 'd'))))
                          or (e.value ? 'v' and not public.is_name_list(e.value -> 'v', 100)));
  elsif k = 'expedition' then
    if jsonb_typeof(t) <> 'object' then return false; end if;
    if t = '{"date": "", "v": []}'::jsonb then return true; end if;   -- the page's starting value: no expedition yet
    if jsonb_typeof(t -> 'date') is distinct from 'string' or not public.is_day(t ->> 'date') then return false; end if;
    return public.is_name_list(t -> 'v', 20);
  elsif k = 'expeditions' then
    if jsonb_typeof(t) <> 'array' then return false; end if;
    if jsonb_array_length(t) > 400 then return false; end if;
    return not exists (select 1 from jsonb_array_elements(t) e
                       where jsonb_typeof(e) <> 'string' or not public.is_day(e #>> '{}'));
  elsif k = 'moons' then
    if jsonb_typeof(t) <> 'array' then return false; end if;
    if jsonb_array_length(t) > 40 then return false; end if;
    return not exists (select 1 from jsonb_array_elements(t) e
                       where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[A-Za-z]{2,20}$');
  end if;
  return true;
end $$;

-- Only the keys a write sets or changes are checked, so a value saved before these rules (a restore, say) never
-- blocks a player's other saves; the cleanup below drops any such value once, here.
create function public.check_journeys() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  k text;
begin
  foreach k in array array['tours', 'expedition', 'expeditions', 'moons'] loop
    if new.data ? k then
      if tg_op = 'INSERT' or (old.data -> k) is distinct from (new.data -> k) then
        if not public.journey_ok(k, new.data -> k) then
          raise exception 'That does not look like saved progress.' using errcode = '22023';
        end if;
      end if;
    end if;
  end loop;
  return new;
end $$;

-- Rows saved before this migration (by a restore or by hand) lose any journey value that breaks the rules, so no
-- account starts out holding one.
update public.progress p
   set data = p.data - array(select k from unnest(array['tours', 'expedition', 'expeditions', 'moons']) k
                             where p.data ? k and not public.journey_ok(k, p.data -> k))
 where exists (select 1 from unnest(array['tours', 'expedition', 'expeditions', 'moons']) k
               where p.data ? k and not public.journey_ok(k, p.data -> k));

create trigger check_journeys before insert or update of data on public.progress
  for each row execute function public.check_journeys();

-- No player calls any of these: the trigger runs as its owner (security definer), so it reaches its helpers
-- whoever writes the row (save_progress, a restore, the owner's scripts) and always gives the same clean refusal,
-- while the helpers are not published as endpoints anyone could call.
revoke execute on function public.check_journeys(), public.journey_ok(text, jsonb), public.is_day(text),
                           public.is_name_list(jsonb, int)
  from public, anon, authenticated;
