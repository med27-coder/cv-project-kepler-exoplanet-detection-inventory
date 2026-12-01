-- CF-005 (docs/plans/CLOUD_FOUNDATIONS.md): prediction records on the server, scored only from NASA's rulings.
-- The page keeps its own calls (progress.calls) for guest play; for an account, each call is also recorded here
-- with the server's own time, the first call on a candidate stands, a call made after NASA ruled is no prediction,
-- and right or wrong is decided only by joining the rulings table, which only the owner's script writes.

-- ---------------------------------------------------------------- NASA's rulings (public observatory data)
create table public.rulings (
  koi      text primary key check (koi ~ '^K\d{5}\.\d{2}$'),
  ruling   text not null check (ruling in ('planet', 'not')),   -- confirmed, or a false positive
  ruled_on date not null,                                        -- when the map's export first saw the ruling
  source   text not null default 'NASA Exoplanet Archive' check (length(source) <= 120)
);
alter table public.rulings enable row level security;
create policy "rulings are public" on public.rulings for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.rulings from public, anon, authenticated;
grant select on public.rulings to anon, authenticated;

-- ---------------------------------------------------------------- each player's calls (private)
create table public.predictions (
  user_id uuid not null references auth.users (id) on delete cascade,
  koi     text not null check (koi ~ '^K\d{5}\.\d{2}$'),
  call    text not null check (call in ('planet', 'not')),
  made_at timestamptz not null default now(),                    -- the server's clock, never the page's
  primary key (user_id, koi)
);
alter table public.predictions enable row level security;
create policy "own predictions" on public.predictions for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.predictions from public, anon, authenticated;
grant select on public.predictions to authenticated;

-- The page sends its calls ({koi: [call, ...]}); new ones are recorded, the first call stands, and a candidate
-- NASA has already ruled on is skipped. Returns how many were recorded.
create function public.record_predictions(calls jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room integer;
  added integer;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if jsonb_typeof(calls) is distinct from 'object' or (select count(*) from jsonb_object_keys(calls)) > 2000 then
    raise exception 'That is not a list of calls.' using errcode = 'P0001';
  end if;
  room := 2000 - (select count(*) from public.predictions where user_id = me);
  insert into public.predictions (user_id, koi, call)
  select me, e.key, e.value ->> 0
  from jsonb_each(calls) e
  where e.key ~ '^K\d{5}\.\d{2}$' and jsonb_typeof(e.value) = 'array' and e.value ->> 0 in ('planet', 'not')
    and not exists (select 1 from public.rulings r where r.koi = e.key)
  order by e.key
  limit greatest(room, 0)
  on conflict (user_id, koi) do nothing;
  get diagnostics added = row_count;
  return added;
end $$;

-- The record: right and wrong only from rulings dated on or after the call; the rest waits.
create function public.my_prediction_record() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'right',   count(*) filter (where r.ruled_on >= p.made_at::date and r.ruling =  p.call),
    'wrong',   count(*) filter (where r.ruled_on >= p.made_at::date and r.ruling <> p.call),
    'waiting', count(*) filter (where r.koi is null),
    'calls',   count(*))
  from public.predictions p left join public.rulings r on r.koi = p.koi
  where p.user_id = auth.uid()
$$;

revoke execute on function public.record_predictions(jsonb), public.my_prediction_record() from public, anon;
grant execute on function public.record_predictions(jsonb), public.my_prediction_record() to authenticated;

-- ---------------------------------------------------------------- DOWNLOAD MY DATA includes the calls
create or replace function public.my_data() returns jsonb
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
                       from public.finds f where f.user_id = me), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(jsonb_build_object('koi', p.koi, 'call', p.call, 'made_at', p.made_at)
                                              order by p.koi)
                             from public.predictions p where p.user_id = me), '[]'::jsonb));
end $$;
revoke execute on function public.my_data() from public, anon;
grant execute on function public.my_data() to authenticated;
