-- The account rules (docs/plans/ACCOUNTS_AND_ACCESS.md): run with `npx supabase@2.122.1 test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(91);

-- helpers: sign up as the auth service would, and act as a signed-in player
create function pg_temp.sign_up(explorer text, email text default null, terms text default '1.2') returns uuid
language plpgsql as $$
declare id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role, created_at)   -- created_at: as the auth service sets it
    values (id, coalesce(email, lower(explorer) || '@explorers.invalid'), jsonb_build_object('explorer_name', explorer, 'terms_version', terms),
            'authenticated', 'authenticated', now());
  return id;
end $$;
create function pg_temp.act_as(id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- ---------------------------------------------------------------- sign-up
select lives_ok($$ select pg_temp.sign_up('NOVA-0001') $$, 'an explorer name signs up');
select is((select count(*)::int from public.profiles p join public.preferences using (user_id)
           join public.progress using (user_id) where explorer_name = 'NOVA-0001'), 1,
          'sign-up makes the profile, preferences and progress rows');
select is((select role from public.profiles where explorer_name = 'NOVA-0001'), 'player', 'new accounts are players');
select throws_ok($$ select pg_temp.sign_up('X') $$, 'P0001', 'Explorer names are 3 to 20 letters, digits or dashes.',
                 'too short a name is refused');
select throws_ok($$ select pg_temp.sign_up('-BAD-') $$, 'P0001', 'Explorer names are 3 to 20 letters, digits or dashes.',
                 'a name starting with a dash is refused');
select lives_ok($$ select pg_temp.sign_up('NOVA-0002', 'someone@example.com') $$,
                'an email with an explorer name signs up (cloud prototype)');
select throws_ok($$ select pg_temp.sign_up('NOVA-0003', 'not-an-email') $$, 'P0001',
                 'Sign up with an email address.', 'something that is not an email is refused');
select throws_ok($$ select pg_temp.sign_up('NOVA-0004', repeat('x', 70) || '@example.com') $$, 'P0001',
                 'Sign up with an email address.', 'an email whose name part is over 64 characters is refused');
select throws_ok($$ select pg_temp.sign_up('nova-0001', 'nova-0001@explorers.invalid') $$, '23505', null,
                 'a taken name is refused, whatever its case');

create temp table ids as select pg_temp.sign_up('ORBITER-7') as orbiter,
                                (select user_id from public.profiles where explorer_name = 'NOVA-0001') as explorer;
grant select on ids to authenticated;

-- ---------------------------------------------------------------- the account cap
create function pg_temp.verified() returns bigint language sql as $$
  select count(*) from public.profiles p join auth.users u on u.id = p.user_id where u.email_confirmed_at is not null $$;
create function pg_temp.unverified() returns bigint language sql as $$
  select count(*) from public.profiles p join auth.users u on u.id = p.user_id where u.email_confirmed_at is null $$;
update auth.users set email_confirmed_at = now() where id = (select orbiter from ids);   -- at least one verified account,
                                                                                   -- also on a fresh database (CI)
update public.limits set max_accounts = pg_temp.verified();
select throws_ok($$ select pg_temp.sign_up('LATECOMER') $$, 'P0001', 'The star map is full for now: no new accounts.',
                 'sign-ups past the cap are refused');
update public.limits set max_accounts = pg_temp.verified() + 1;
select lives_ok($$ select pg_temp.sign_up('WAITING-1'); select pg_temp.sign_up('WAITING-2') $$,
                'A-02: accounts waiting for their email link do not count toward the cap');
update public.limits set max_accounts = 200, max_unverified_per_hour = (select count(*) from public.profiles p
  join auth.users u on u.id = p.user_id where u.email_confirmed_at is null and u.created_at > now() - interval '1 hour');
select throws_ok($$ select pg_temp.sign_up('ONE-TOO-MANY') $$, 'P0001',
                 'Too many sign-ups are waiting for their email link. Please try again later.',
                 'A-02: unverified sign-ups are limited per hour');
update public.limits set max_unverified_per_hour = 30;
update public.limits set max_accounts = pg_temp.verified();
select throws_ok($$ update auth.users set email_confirmed_at = now()
                    where id = (select user_id from public.profiles where explorer_name = 'WAITING-2') $$,
                 'P0001', 'The star map is full for now: no new accounts.',
                 'A-02: confirming an email past the cap is refused, so the cap is hard');
update public.limits set max_accounts = 200;
update auth.users set created_at = now() - interval '3 days' where id = (select user_id from public.profiles where explorer_name = 'WAITING-2');
select lives_ok($$ select pg_temp.sign_up('MAKES-ROOM') $$, 'a sign-up first clears accounts unverified for 48 hours');
select is((select count(*)::int from public.profiles where explorer_name = 'WAITING-2'), 0, 'so the old one is gone');
update auth.users set created_at = now() - interval '3 days' where id = (select user_id from public.profiles where explorer_name = 'WAITING-1');
update auth.users set created_at = now() - interval '3 days', email_confirmed_at = now() - interval '3 days'
  where id = (select user_id from public.profiles where explorer_name = 'MAKES-ROOM');
select ok(public.purge_unverified() >= 1, 'A-02: old unverified accounts are purged');
select is((select count(*)::int from public.profiles where explorer_name in ('WAITING-1', 'MAKES-ROOM')), 1,
          'only the unverified one: a verified account of the same age stays');
select pg_temp.act_as((select explorer from ids));
select throws_ok($$ select public.purge_unverified() $$, '42501', null, 'players cannot purge');
reset role;

-- ---------------------------------------------------------------- testers (only the owner, at most max_testers)
update public.limits set max_testers = (select count(*) from public.profiles where role = 'tester') + 1;   -- room for one more
select lives_ok($$ update public.profiles set role = 'tester' where explorer_name = 'ORBITER-7' $$, 'the owner makes a tester directly');
select throws_ok($$ update public.profiles set role = 'tester' where explorer_name = 'NOVA-0001' $$, 'P0001',
                 'Tester limit reached.', 'testers past the limit are refused');
update public.limits set max_testers = 5;

-- ---------------------------------------------------------------- saving and loading (as NOVA-0001)
select pg_temp.act_as((select explorer from ids));
select lives_ok($$ select public.save_progress('{"eggs": {"pluto": "2026-11-10"}, "ach": {"first-light": "2026-11-12"},
  "sound": false, "backdrop": "still", "systems": ["Kepler-16"], "seen": "abc,1z", "comets": 3, "junk": "x"}') $$,
  'a save is accepted');
select throws_ok($$ select public.save_progress('{}') $$, 'P0002', 'Saving too often.', 'a second save at once is refused');
reset role;
update public.limits set save_gap = interval '0';   -- the rest of the tests save freely
select pg_temp.act_as((select explorer from ids));

select lives_ok($$ select public.save_progress('{"eggs": {"pluto": "2026-11-15"}, "ach": {"first-light": "2026-11-11"}}') $$,
                'a partial save from an older browser is accepted');
select is(public.load_progress() -> 'eggs' ->> 'pluto', '2026-11-10', 'a find keeps its earliest date (later date ignored)');
select is(public.load_progress() -> 'ach' ->> 'first-light', '2026-11-11', 'a find keeps its earliest date (earlier date taken)');
select is(public.load_progress() -> 'systems', '["Kepler-16"]'::jsonb, 'a partial save keeps what it left out');
select is((public.load_progress() -> 'comets')::int, 3, 'counters are kept');
select ok(not public.load_progress() ? 'junk', 'unknown keys are dropped');
select is(public.load_progress() ->> 'backdrop', 'still', 'preferences are saved');
select is(public.load_progress() ->> 'explorer', 'NOVA-0001', 'the load names the explorer');
select ok(not (public.load_progress() ? 'email'), 'the load never carries the email');
select lives_ok($$ select public.save_progress('{"ach": {"star-hopper": "2099-01-01"}}') $$, 'a save with a future find is accepted');
select ok(not (public.load_progress() -> 'ach' ? 'star-hopper'), 'a find dated in the future is skipped');

select throws_ok($$ select public.save_progress(jsonb_build_object('seen', repeat('a,', 45000))) $$, '22023',
                 'That does not look like saved progress.', 'an oversized stars-seen list is refused');
select throws_ok($$ select public.save_progress('{"systems": "not a list"}') $$, '22023',
                 'That does not look like saved progress.', 'a wrong type is refused');
select lives_ok($$ select public.save_progress('{"backdrop": "neon"}') $$, 'a save with an invalid setting is accepted');
select is(public.load_progress() ->> 'backdrop', 'still', 'an invalid setting value is ignored');
select lives_ok($$ select public.save_progress('{"favoriteWorld": "Kepler-442 b", "motto": "Every star has a story."}') $$,
                'a favourite world and a motto are saved');
select throws_ok($$ select public.save_progress('{"motto": "<b>hi</b>"}') $$, '22023',
                 'That does not look like saved progress.', 'a motto with characters the card cannot draw is refused');
select is(public.load_progress() ->> 'favoriteWorld', 'Kepler-442 b', 'the favourite world loads');

-- ---------------------------------------------------------------- the catalog: only real ids are kept
select lives_ok($$ select public.save_progress('{"eggs": {"no-such-egg": "2026-11-20", "sun": "2026-11-20"}}') $$,
                'a save naming an unknown id is still accepted');
select ok(not (public.load_progress() -> 'eggs' ? 'no-such-egg'), 'the unknown id is skipped');
select is(public.load_progress() -> 'eggs' ->> 'sun', '2026-11-20', 'the rest of that save is kept');

-- ---------------------------------------------------------------- privacy
select throws_ok($$ insert into public.finds values ((select orbiter from ids), 'egg', 'x', current_date) $$, '42501',
                 null, 'a player cannot write a table directly');
select throws_ok($$ update public.profiles set role = 'tester' $$, '42501', null, 'a player cannot make itself a tester');
select throws_ok($$ select * from public.audit_log $$, '42501', null, 'a player cannot read the audit log');
select throws_ok($$ select * from public.catalog $$, '42501', null, 'a player cannot read the catalog');
reset role;
select pg_temp.act_as((select orbiter from ids));
select is((select count(*)::int from public.finds), 0, 'another player sees none of these finds');
select is((select count(*)::int from public.profiles), 1, 'another player sees only its own profile');

-- ---------------------------------------------------------------- the security review's fixes
reset role;
select ok((select count(*) from public.catalog where kind = 'ach') >= 81, 'the catalog holds the achievements');
select ok((select count(*) from public.catalog where kind = 'egg') >= 38, 'the catalog holds the easter eggs');
select fk_ok('public', 'finds', array['kind', 'item_id'], 'public', 'catalog', array['kind', 'item_id'],
             'a find must name a catalog id');
select lives_ok($$ update auth.users set email_change = 'new.address@example.com' where id = (select orbiter from ids) $$,
                'an email change can start (Supabase confirms it at both addresses)');
select throws_ok($$ update auth.users set phone = '15550100' where id = (select orbiter from ids) $$,
                 'P0001', 'Explorer accounts have no phone.', 'an explorer cannot add a phone');
select lives_ok($$ update auth.users set last_sign_in_at = now() where id = (select orbiter from ids) $$,
                'normal sign-ins still update the account');
insert into public.catalog (kind, item_id, added_on)   -- 301 test ids, so the cap can be reached
  select 'egg', 'egg-' || n, current_date from generate_series(1, 300) n union all select 'egg', 'one-more', current_date;
select pg_temp.act_as((select orbiter from ids));
select lives_ok($$ select public.save_progress(jsonb_build_object('eggs',
                     (select jsonb_object_agg('egg-' || n, '2026-11-01') from generate_series(1, 300) n))) $$,
                '300 eggs fit');
select throws_ok($$ select public.save_progress('{"eggs": {"one-more": "2026-11-02"}}') $$, '22023', 'Too many finds.',
                 'the cap counts the account total, not one save');
reset role;
update public.limits set save_gap = interval '1 hour';
select pg_temp.act_as((select orbiter from ids));
select throws_ok($$ select public.reset_progress() $$, 'P0002', 'Saving too often.', 'reset obeys the save gap');
select throws_ok($$ select public.set_role('ORBITER-7', 'tester') $$, '42501', null,
                 'a player cannot set roles');
reset role;
update public.limits set save_gap = interval '0';

-- ---------------------------------------------------------------- set_role (the owner's script only)
select lives_ok($$ select public.set_role('nova-0001', 'tester') $$, 'the owner makes a tester');
select throws_ok($$ select public.set_role('ORBITER-7', 'owner') $$, '23514', null, 'only player and tester exist');
select is((select count(*)::int from public.audit_log where action = 'role tester' and target = 'NOVA-0001'), 1, 'role changes are logged');
select throws_ok($$ select public.set_role('NOBODY', 'tester') $$, 'P0001', 'No explorer named NOBODY.',
                 'an unknown explorer is reported');
select pg_temp.act_as((select explorer from ids));
select is(public.load_progress() ->> 'role', 'tester', 'a tester sees its role on load');

-- ---------------------------------------------------------------- the player's rights (20261130000000_player_rights.sql)
reset role;
select throws_ok($$ select pg_temp.sign_up('NO-TERMS', null, null) $$, 'P0001',
                 'Please accept the Terms of Use and the Privacy Notice.', 'sign-up without accepting the Terms is refused');
select throws_ok($$ select pg_temp.sign_up('OLD-TERMS', null, '1.1') $$, 'P0001',
                 'Please accept the Terms of Use and the Privacy Notice.', 'an older version of the Terms is refused');
select is((select terms_version from public.profiles where explorer_name = 'NOVA-0001'), '1.2',
          'sign-up records which Terms were accepted');
select isnt((select terms_at from public.profiles where explorer_name = 'NOVA-0001'), null, 'and when');
select pg_temp.act_as((select explorer from ids));
select is((public.load_progress() ->> 'termsOk')::boolean, true, 'the current Terms: nothing to ask');
reset role;
update public.progress set updated_at = now() - interval '1 hour' where user_id = (select explorer from ids);   -- no save gap
update public.profiles set terms_version = '1.1' where explorer_name = 'NOVA-0001';
select pg_temp.act_as((select explorer from ids));
select is((public.load_progress() ->> 'termsOk')::boolean, false, 'new Terms: the page asks again');
select throws_ok($$ select public.save_progress('{"motto": "NOT YET"}') $$, 'P0001',
                 'Please accept the new Terms of Use and Privacy Notice first.', 'A-08: no save before accepting the new Terms');
select throws_ok($$ select public.record_predictions('{"K00042.01": ["planet"]}') $$, 'P0001',
                 'Please accept the new Terms of Use and Privacy Notice first.', 'A-08: no call recorded either');
select ok((public.my_data() -> 'profile') is not null, 'but the player can still read their own data');
select throws_ok($$ select public.accept_terms('1.1') $$, 'P0001', 'Those are not the current Terms.',
                 'only the current version can be accepted');
select lives_ok($$ select public.accept_terms('1.2') $$, 'accepting the new Terms');
select is((public.load_progress() ->> 'termsOk')::boolean, true, 'and then nothing to ask');
select is(public.my_data() #>> '{account,email}', 'nova-0001@explorers.invalid',
          'DOWNLOAD MY DATA includes the account email (the player''s own data)');
select ok(public.my_data() -> 'profile' ? 'explorer_name' and not (public.my_data() -> 'profile' ? 'user_id'),
          'and the profile, without internal ids');
reset role;

-- ---------------------------------------------------------------- predictions (20261201000000_predictions.sql)
reset role;
insert into public.rulings (koi, ruling, ruled_on) values ('K00003.01', 'planet', current_date - 30);
set local role anon;
select is((select count(*)::int from public.rulings), 1, 'NASA''s rulings are public');
select throws_ok($$ insert into public.rulings values ('K00009.01', 'planet', current_date) $$, '42501', null,
                 'nobody but the owner writes a ruling');
reset role;
select pg_temp.act_as((select explorer from ids));
select is(public.record_predictions('{"K00001.01": ["planet"], "K00002.01": ["not"], "K00003.01": ["planet"], "bad": ["x"], "K00004.01": ["maybe"]}'),
          2, 'new calls are recorded; a candidate already ruled on, a bad id and a bad call are skipped');
select is(public.record_predictions('{"K00001.01": ["not"]}'), 0, 'a call cannot be changed later');
select is((select call from public.predictions where koi = 'K00001.01'), 'planet', 'the first call stands');
select throws_ok($$ insert into public.predictions (user_id, koi, call) values (auth.uid(), 'K00005.01', 'planet') $$,
                 '42501', null, 'calls are never written directly');
select throws_ok($$ select public.record_predictions('[1, 2]') $$, 'P0001', 'That is not a list of calls.',
                 'only a list of calls is accepted');
reset role;
insert into public.rulings (koi, ruling, ruled_on) values ('K00001.01', 'planet', current_date + 1),
                                                          ('K00002.01', 'planet', current_date + 1);
select pg_temp.act_as((select explorer from ids));
select is(public.my_prediction_record(), '{"right": 1, "wrong": 1, "waiting": 0, "calls": 2}'::jsonb,
          'right and wrong come only from NASA''s rulings');
select is(jsonb_array_length(public.my_data() -> 'predictions'), 2, 'DOWNLOAD MY DATA includes the calls');
select pg_temp.act_as((select orbiter from ids));
select is((select count(*)::int from public.predictions), 0, 'nobody sees another explorer''s calls');
select is(public.my_prediction_record() ->> 'calls', '0', 'and their record is their own');
reset role;

-- ---------------------------------------------------------------- reset and delete
reset role;
select pg_temp.act_as((select explorer from ids));
select public.reset_progress();
select is(public.load_progress() -> 'eggs', '{}'::jsonb, 'reset forgets every find');
select public.delete_my_account();
reset role;
select is((select count(*)::int from public.profiles where explorer_name = 'NOVA-0001'), 0,
          'DELETE MY ACCOUNT removes the account and its rows');

select * from finish();
rollback;
