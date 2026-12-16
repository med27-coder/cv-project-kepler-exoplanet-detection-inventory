-- Tours, the daily expedition and the moon pages opened (v1.9.9.3 tours, v1.9.9.9.7 onward the moons): saved in the
-- browser since they shipped, but save_progress kept only the keys it knew, so an account would drop them. They join
-- the list here, each checked for its type and size with the page's own limits (mergeProgress, 48-gallery.js): at
-- most 40 tours, one expedition, 400 expedition days and 40 moons, each moon's name letters only.

create or replace function public.progress_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['systems', 'seen', 'viewed', 'finalEmblem', 'whiteHole', 'calls', 'notified', 'showcase', 'levels',
               'toured', 'daily', 'lastExport', 'lastStars', 'outfits', 'astroVisits', 'astroLastRoll', 'astroDry',
               'astroDays', 'comets', 'asteroids', 'ufos', 'meteors', 'favoriteWorld', 'motto',
               'tours', 'expedition', 'expeditions', 'moons']
$$;

create function public.check_journeys() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.data ? 'tours' and (jsonb_typeof(new.data -> 'tours') <> 'object'
                              or (select count(*) from jsonb_object_keys(new.data -> 'tours')) > 40))
     or (new.data ? 'expedition' and jsonb_typeof(new.data -> 'expedition') <> 'object')
     or (new.data ? 'expeditions' and (jsonb_typeof(new.data -> 'expeditions') <> 'array'
                                       or jsonb_array_length(new.data -> 'expeditions') > 400))
     or (new.data ? 'moons' and (jsonb_typeof(new.data -> 'moons') <> 'array'
                                 or jsonb_array_length(new.data -> 'moons') > 40
                                 or exists (select 1 from jsonb_array_elements(new.data -> 'moons') m
                                            where jsonb_typeof(m) <> 'string' or (m #>> '{}') !~ '^[A-Za-z]{2,20}$')))
  then
    raise exception 'That does not look like saved progress.' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger check_journeys before insert or update of data on public.progress
  for each row execute function public.check_journeys();
