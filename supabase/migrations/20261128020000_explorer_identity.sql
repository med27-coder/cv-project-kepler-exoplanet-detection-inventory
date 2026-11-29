-- The explorer's identity (v1.9.9.2, docs/plans/EXPLORER_JOURNEY.md D): a favourite world and an optional motto,
-- saved with the rest of the progress. Both are short strings in the page's own limits: the favourite a planet's
-- name as the map shows it, the motto only the letters the explorer card can draw (A-Z, digits, space and . , - / ? % :).

create or replace function public.progress_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array['systems', 'seen', 'viewed', 'finalEmblem', 'whiteHole', 'calls', 'notified', 'showcase', 'levels',
               'toured', 'daily', 'lastExport', 'lastStars', 'outfits', 'astroVisits', 'astroLastRoll', 'astroDry',
               'astroDays', 'comets', 'asteroids', 'ufos', 'meteors', 'favoriteWorld', 'motto']
$$;

-- save_progress checks the older keys; this checks the two new ones on every write of the progress row.
create function public.check_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.data ? 'favoriteWorld' and (jsonb_typeof(new.data -> 'favoriteWorld') <> 'string'
                                      or (new.data ->> 'favoriteWorld') !~ '^[A-Za-z0-9 .+''-]{0,60}$'))
     or (new.data ? 'motto' and (jsonb_typeof(new.data -> 'motto') <> 'string'
                                 or (new.data ->> 'motto') !~ '^[A-Za-z0-9 .,/?%:-]{0,40}$'))
  then
    raise exception 'That does not look like saved progress.' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger check_identity before insert or update of data on public.progress
  for each row execute function public.check_identity();
