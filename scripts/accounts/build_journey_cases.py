"""Write supabase/tests/journeys.test.sql: awkward saved journeys (tours, today's expedition, the expeditions done,
the moons opened), shaped by the page's own fitJourneys (web/src/48-gallery.js, run in node), each saved to the
account database, which must accept every one. The page and the database keep the same rules in two languages;
this is the test that they agree on what the page actually sends.

    .venv/Scripts/python scripts/accounts/build_journey_cases.py           # rewrite the test file
    .venv/Scripts/python scripts/accounts/build_journey_cases.py --check   # fail if it is out of date (tests do this)
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GALLERY = ROOT / 'web' / 'src' / '48-gallery.js'
OUT = ROOT / 'supabase' / 'tests' / 'journeys.test.sql'

DAY = '2026-12-16'
LONG = 'x' * 59                      # the longest name kept (under 60 characters)
WIDE = '\U0001fa90' * 59             # 59 characters, 118 UTF-16 units: counted as characters, as the database does

# Each case: (what it is, progress as the page might hold it after a merge or an old save).
CASES: list[tuple[str, dict]] = [
    ('a new player', {'tours': {}, 'expedition': {'date': '', 'v': []}, 'expeditions': [], 'moons': []}),
    ('nothing saved yet', {}),
    ('the wrong types everywhere', {'tours': ['classics'], 'expedition': ['x'], 'expeditions': 'x', 'moons': 'Io'}),
    ('null values', {'tours': None, 'expedition': None, 'expeditions': None, 'moons': None}),
    ('more tours than the log keeps', {'tours': {f'tour-{i}': {'s': DAY, 'd': '', 'v': ['Kepler-10']} for i in range(45)}}),
    ('a tour with too many stops', {'tours': {'long': {'s': DAY, 'd': DAY, 'v': [f'Kepler-{i}' for i in range(130)]}}}),
    ('bad tour ids and days', {'tours': {
        '__proto__': {'s': DAY}, 'has space': {'s': DAY}, 'x' * 41: {'s': DAY}, 'no-start': {'d': DAY},
        'bad-start': {'s': '2026-99-99'}, 'year-0': {'s': '0000-01-01'}, 'number-start': {'s': 20261216},
        'bad-done': {'s': DAY, 'd': 'soon'}, 'not-an-object': 'x', 'good': {'s': DAY}}}),
    ('long and odd stop names', {'tours': {'names': {'s': DAY, 'v': [LONG, LONG + 'x', WIDE, WIDE + 'x', 7, None, LONG]}}}),
    ('an expedition with too many stops', {'expedition': {'date': DAY, 'v': [f'Kepler-{i}' for i in range(30)]}}),
    ('an expedition without a real day', {'expedition': {'date': '2026-02-30', 'v': ['Kepler-10']}}),
    ('an expedition without its stops', {'expedition': {'date': DAY}}),
    ('too many expedition days, some bad', {'expeditions': [str(date(2025, 1, 1) + timedelta(days=i)) for i in range(450)]
                                            + ['2026-13-01', '', 5, DAY, DAY]}),
    ('text the database cannot store', {'tours': {'odd': {'s': DAY, 'v': ['Kepler-10\x00', '\ud800', 'x\udc00', '\U0001fa90', 'Kepler-11']}},
                                       'expedition': {'date': DAY, 'v': ['\x00', 'Kepler-12']}}),
    ('moons good and bad', {'moons': ['Io', 'Europa', 'Not-a-moon', 'I', 'O' * 21, 5, 'Io']
                                     + [f'Moon{chr(97 + i % 26)}{chr(97 + i // 26)}' for i in range(60)]}),
]


def _page(expr: str):
    """Evaluate `expr` in node after the page's marked rules (48-gallery.js, // parity:start to // parity:end)."""
    src = GALLERY.read_text(encoding='utf-8')
    if src.count('// parity:start') != 1 or src.count('// parity:end') != 1:
        raise SystemExit('the parity markers in 48-gallery.js are missing or doubled')
    block = src[src.index('// parity:start'):src.index('// parity:end')]
    run = subprocess.run(['node', '-e', f'{block}\nconsole.log(JSON.stringify({expr}));'],
                         check=False, capture_output=True, text=True, encoding='utf-8')
    if run.returncode != 0:
        raise SystemExit(f'the marked part of 48-gallery.js does not run on its own: {run.stderr[-400:]}')
    return json.loads(run.stdout)


def page_limits() -> dict:
    return _page('JOURNEY_LIMITS')


def fitted() -> list[dict]:
    """Run the page's marked rules (48-gallery.js, // parity:start to // parity:end) in node on every case."""
    return _page(f'{json.dumps([case for _, case in CASES])}.map(fitJourneys)')


# Before each case the player saves this (valid, and unlike any case), so every case changes all four values and
# the database checks each one (it checks only the values a save changes).
RESET = {'tours': {'reset': {'s': '2000-01-01'}}, 'expedition': {'date': '2000-01-01', 'v': ['reset']},
         'expeditions': ['2000-01-01'], 'moons': ['Reset']}


def _call(payload: dict) -> str:
    text = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
    if '$j$' in text or '$$' in text:
        raise SystemExit(f'{text[:60]} would break the quoting')
    return f'public.save_progress($j${text}$j$::jsonb)'


def _save(payload: dict) -> str:
    return f'$$ select {_call(payload)} $$'


def _over_the_limits(limits: dict) -> list[tuple[str, dict]]:
    """One value per limit, one step past it: the database must refuse each, so its limits cannot drift above the
    page's (the accepted cases above show they are not below)."""
    days = [str(date(2025, 1, 1) + timedelta(days=i)) for i in range(limits['days'] + 1)]
    return [
        ('one tour too many', {'tours': {f't{i}': {'s': DAY} for i in range(limits['tours'] + 1)}}),
        ('one tour stop too many', {'tours': {'t': {'s': DAY, 'v': [f'K{i}' for i in range(limits['tourStops'] + 1)]}}}),
        ('one expedition stop too many', {'expedition': {'date': DAY, 'v': [f'K{i}' for i in range(limits['expeditionStops'] + 1)]}}),
        ('one expedition day too many', {'expeditions': days}),
        ('one moon too many', {'moons': [f'Moon{chr(97 + i % 26)}{chr(97 + i // 26)}' for i in range(limits['moons'] + 1)]}),
        ('a name one character too long', {'tours': {'t': {'s': DAY, 'v': ['x' * limits['nameChars']]}}}),
    ]


def render() -> str:
    rows = []
    for (name, _), fit in zip(CASES, fitted(), strict=True):
        rows.append(f'do $d$ begin perform {_call(RESET)}; end $d$;   -- reset')
        rows.append(f"select lives_ok({_save(fit)},\n"
                    f"                'the page''s shape of {name.replace(chr(39), chr(39) * 2)} is accepted');")
    for name, value in _over_the_limits(page_limits()):
        rows.append(f"select throws_ok({_save(value)}, '22023',\n"
                    f"                 'That does not look like saved progress.', '{name} is refused');")
    return '\n'.join([
        '-- Generated by scripts/accounts/build_journey_cases.py from the page\'s fitJourneys (web/src/48-gallery.js).',
        '-- Do not edit: change the cases there and run it again. Run with `npx supabase@2.122.1 test db`.',
        'begin;',
        'create extension if not exists pgtap with schema extensions;',
        f'select plan({sum(r.startswith(("select lives_ok", "select throws_ok")) for r in rows) + 1});',
        '',
        'update public.limits set save_gap = interval \'0\';   -- every case saves at once',
        'create temp table player as select gen_random_uuid() as id;',
        'insert into auth.users (id, email, raw_user_meta_data, aud, role)',
        ("  select id, 'journey-01@explorers.invalid', '{\"explorer_name\": \"JOURNEY-01\"}', 'authenticated', 'authenticated'"
        ' from player;'),
        "select set_config('request.jwt.claims', json_build_object('sub', (select id from player), 'role', 'authenticated')::text, true);",
        'grant select on player to authenticated;',
        'set local role authenticated;',
        '',
        *rows,
        '',
        '-- and the cases matter: one of them, unshaped, is refused',
        'select throws_ok($$ select public.save_progress(\'{"moons": ["Not-a-moon"]}\') $$, \'22023\',',
        "                 'That does not look like saved progress.', 'an unshaped value is refused');",
        '',
        'select * from finish();',
        'rollback;',
        '',
    ])


def main() -> None:
    text = render()
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            raise SystemExit(f'{OUT.relative_to(ROOT)} is out of date: run scripts/accounts/build_journey_cases.py')
        print(f'{OUT.relative_to(ROOT)} is up to date')
        return
    OUT.write_text(text, encoding='utf-8', newline='\n')
    print(f'wrote {OUT.relative_to(ROOT)} ({len(CASES)} cases)')


if __name__ == '__main__':
    main()
