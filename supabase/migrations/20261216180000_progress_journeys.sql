-- Tours, the daily expedition and the moon pages opened (v1.9.9.3 tours, v1.9.9.9.7 onward the moons): saved in the
-- browser since they shipped, but save_progress kept only the keys it knew, so an account would drop them. They join
-- the list here, each checked, outside and in, with the page's own limits (mergeProgress, 48-gallery.js):
--   tours        at most 40, each {s: a date, d: a date or '', v: at most 100 names under 60 characters}
--   expedition   {date: a date, v: at most 20 names under 60 characters}, both required (the page skips it otherwise)
--   expeditions  at most 400 dates
--   moons        at most 40 names, letters only (the same pattern as 48-gallery.js; tests/test_solar_system.py checks
--                both and that every moon with a page fits it)
-- Each value's type is checked on its own before anything looks inside it, so a wrong type always gets the same
-- refusal, never a raw jsonb error.

create or replace function public.progress_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['systems', 'seen', 'viewed', 'finalEmblem', 'whiteHole', 'calls', 'notified', 'showcase', 'levels',
               'toured', 'daily', 'lastExport', 'lastStars', 'outfits', 'astroVisits', 'astroLastRoll', 'astroDry',
               'astroDays', 'comets', 'asteroids', 'ufos', 'meteors', 'favoriteWorld', 'motto',
               'tours', 'expedition', 'expeditions', 'moons']
$$;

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

create function public.check_journeys() returns trigger
language plpgsql set search_path = '' as $$
declare
  bad boolean := false;
  t jsonb;
  dated constant text := '^\d{4}-\d{2}-\d{2}$';
begin
  if new.data ? 'tours' then
    t := new.data -> 'tours';
    if jsonb_typeof(t) <> 'object' then
      bad := true;
    elsif (select count(*) from jsonb_object_keys(t)) > 40 then
      bad := true;
    elsif exists (select 1 from jsonb_each(t) e
                  where e.key !~ '^[\w-]{1,40}$'
                     or jsonb_typeof(e.value) <> 'object'
                     or coalesce(e.value ->> 's', '') !~ dated
                     or (e.value ? 'd' and (jsonb_typeof(e.value -> 'd') <> 'string'
                                            or (e.value ->> 'd') !~ ('(' || dated || ')|^$')))
                     or (e.value ? 'v' and not public.is_name_list(e.value -> 'v', 100))) then
      bad := true;
    end if;
  end if;

  if not bad and new.data ? 'expedition' then
    t := new.data -> 'expedition';
    if jsonb_typeof(t) <> 'object' then
      bad := true;
    elsif jsonb_typeof(t -> 'date') is distinct from 'string' or (t ->> 'date') !~ dated
          or not public.is_name_list(t -> 'v', 20) then
      bad := true;
    end if;
  end if;

  if not bad and new.data ? 'expeditions' then
    t := new.data -> 'expeditions';
    if jsonb_typeof(t) <> 'array' or jsonb_array_length(t) > 400 then
      bad := true;
    elsif exists (select 1 from jsonb_array_elements(t) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ dated) then
      bad := true;
    end if;
  end if;

  if not bad and new.data ? 'moons' then
    t := new.data -> 'moons';
    if jsonb_typeof(t) <> 'array' or jsonb_array_length(t) > 40 then
      bad := true;
    elsif exists (select 1 from jsonb_array_elements(t) e
                  where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[A-Za-z]{2,20}$') then
      bad := true;
    end if;
  end if;

  if bad then
    raise exception 'That does not look like saved progress.' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger check_journeys before insert or update of data on public.progress
  for each row execute function public.check_journeys();

-- Only the trigger uses these (inside save_progress, which runs as the owner): no player calls them directly.
revoke execute on function public.check_journeys(), public.is_name_list(jsonb, int) from public, anon, authenticated;
