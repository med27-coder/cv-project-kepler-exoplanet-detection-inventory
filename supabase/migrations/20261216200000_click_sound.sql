-- The click sound (v1.9.9.9.9.7, web/src/49b-trophies.js): on unless the player turns it off in Settings, saved as
-- progress.clicks, a true or false (48-gallery.js's mergeProgress keeps only those).

create or replace function public.progress_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['systems', 'seen', 'viewed', 'finalEmblem', 'whiteHole', 'calls', 'notified', 'showcase', 'levels',
               'toured', 'daily', 'lastExport', 'lastStars', 'outfits', 'astroVisits', 'astroLastRoll', 'astroDry',
               'astroDays', 'comets', 'asteroids', 'ufos', 'meteors', 'favoriteWorld', 'motto',
               'tours', 'expedition', 'expeditions', 'moons', 'clicks']
$$;

create function public.check_clicks() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.data ? 'clicks' and jsonb_typeof(new.data -> 'clicks') <> 'boolean' then
    raise exception 'That does not look like saved progress.' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger check_clicks before insert or update of data on public.progress
  for each row execute function public.check_clicks();
