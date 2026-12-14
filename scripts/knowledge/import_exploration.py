"""Import the human exploration layer (docs/plans/HUMAN_EXPLORATION.md): spacecraft, programmes and debris events.

Stages, each recorded so a person can see where every value came from:

1. **Acquire**: GCAT's catalogues (J. McDowell, CC-BY) and NASA ODPO's History of On-orbit Satellite
   Fragmentations go to `data/raw/` (git-ignored). Each file's URL, date, size, row count and SHA-256 go to
   `knowledge/exploration/manifest.json`.
2. **Normalise**: GCAT dates to ISO (a trailing `?` marks an uncertain date), state codes to names, GCAT status
   codes to the words GCAT's own documentation gives them.
3. **Select**: every payload GCAT lists beyond Earth orbit, plus the Earth-orbit craft in `SELECTED` (discovery
   telescopes and firsts). A working satellite in Earth orbit is not listed (the plan's rule 1).
4. **Cross-reference**: each craft keeps the identifiers every source gives it (`gcat:D00578`, `cospar:1977-084A`,
   `norad:10321`, `nssdca:1977-084A`, `horizons:-31`). A match on an identifier merges; a match on a name alone
   never does: it goes to `review_queue.json` for a person.
5. **Images**: `images.json` is the image registry; every record is checked against the licence rules.

Source IDs are the sources' own identifiers with a namespace, never numbers this script invents: a re-import in a
different order cannot change what an id means.

    python scripts/knowledge/import_exploration.py            # download what is missing, then build
    python scripts/knowledge/import_exploration.py --refresh  # download everything again
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import urllib.request
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data' / 'raw'
OUT = ROOT / 'knowledge' / 'exploration'
GCAT = 'https://planet4589.org/space/gcat/tsv/'
FILES = {  # local path -> URL
    'gcat/satcat.tsv': GCAT + 'cat/satcat.tsv',
    'gcat/deepcat.tsv': GCAT + 'cat/deepcat.tsv',
    'gcat/hcocat.tsv': GCAT + 'cat/hcocat.tsv',
    'gcat/landercat.tsv': GCAT + 'cat/landercat.tsv',
    'gcat/orgs.tsv': GCAT + 'tables/orgs.tsv',
    'odpo/HOOSF_16e.pdf': 'https://orbitaldebris.jsc.nasa.gov/library/HOOSF_16e.pdf',
}
CREDIT_GCAT = 'data from GCAT (J. McDowell, planet4589.org/space/gcat)'

# GCAT status codes, in the words of GCAT's "Phases and Status values" page. Codes not listed keep their code.
STATUS = {
    'O': 'in orbit', 'OX': 'in orbit, no recent tracking', 'AO': 'attached in orbit', 'E': 'exploded',
    'R': 'reentered', 'R?': 'reentered (uncertain)', 'D': 'deorbited', 'L': 'landed', 'L?': 'landed (uncertain)',
    'AR': 'reentered while attached', 'DK': 'docked', 'C': 'collided', 'N': 'renamed', 'LO': 'lifted off',
    'EO': 'left Earth', 'EAO': 'left Earth, attached to another craft',
}

# Earth-orbit craft that belong in the map (rule 1): discovery telescopes and firsts. GCAT ids; the reason is the
# map's choice, the dates and owners come from GCAT. Craft that GCAT also lists beyond Earth orbit (Kepler, TESS,
# Gaia, Spitzer, JWST) are selected there already.
SELECTED = {
    'S00002': 'the first satellite (Sputnik 1)',
    'S00004': "the United States' first satellite",
    'S00005': 'the oldest satellite still in orbit',
    'S00103': 'carried the first person to orbit Earth, Yuri Gagarin',
    'S00595': 'carried the first woman in space, Valentina Tereshkova',
    'S01274': 'from it Alexei Leonov made the first spacewalk',
    'S01778': "France's first satellite on its own rocket",
    'S04330': "Japan's first satellite",
    'S04382': "China's first satellite",
    'S05580': "the United Kingdom's first satellite on its own rocket",
    'S11899': "India's first satellite on its own rocket",
    'S19519': "Israel's first satellite",
    'S33506': "Iran's first satellite",
    'S39026': "North Korea's first satellite in orbit",
    'S52894': "South Korea's first satellite on its own rocket (Nuri)",
    'S06633': 'Skylab, the first US space station',
    'S16609': 'Mir, the Soviet and Russian space station',
    'S25544': 'Zarya, the first module of the International Space Station',
    'S37820': "Tiangong 1, China's first space station module",
    'S28043': "Shenzhou 5, China's first crewed flight",
    'S45623': 'the first crew launched by a company (SpaceX Demo-2)',
    'S20580': 'the Hubble Space Telescope',
    'S29678': 'CoRoT, the first space telescope built to find exoplanets by their transits',
    'S36119': 'WISE, the infrared sky survey',
    'S44874': 'CHEOPS, which measures known exoplanets',
}

# Debris events, by significance (the plan's tiers). The parent object is a GCAT id; fragment counts come from
# GCAT and the event's date, cause and height from NASA ODPO. `why` is the map's own short reason, for review.
DEBRIS = [
    ('S', 'S25730', 'anti-satellite test', ('China destroyed its own weather satellite Fengyun-1C with a missile: '
     'the largest debris cloud ever made.')),
    ('S', 'S24946', 'accidental collision', ('The first accidental collision of two intact satellites: a working '
     'Iridium 33 and the derelict Kosmos-2251.')),
    ('S', 'S22675', 'accidental collision', ('The other half of the first accidental collision of two intact '
     'satellites.')),
    ('S', 'S13552', 'anti-satellite test', ('Russia destroyed its derelict satellite Kosmos-1408 with a missile; '
     'the crew of the International Space Station sheltered in their spacecraft as the cloud passed.')),
    ('S', 'S00001', 'first object', ('The rocket stage that carried Sputnik 1 reached orbit too: the first piece '
     'of hardware in orbit that was not a working satellite.')),
    ('A', 'S43947', 'anti-satellite test', ("India's Mission Shakti test; done low, so its debris came down within "
     'a few years.')),
    ('A', 'S29651', 'deliberate destruction', ('The United States destroyed its failed satellite USA 193 with a '
     'missile before it reentered.')),
    ('D', 'S06633', 'station ending', 'Skylab fell back uncontrolled; pieces landed in Western Australia.'),
    ('D', 'S16609', 'station ending', 'Mir was brought down on purpose over the South Pacific.'),
    ('D', 'S37820', 'station ending', "China's Tiangong 1 fell back uncontrolled over the South Pacific."),
]
# Rule 1 of the image registry: what a licence allows. Anything else is linked, never copied.
COPY_ALLOWED = {'us-gov-public-domain', 'cc0', 'cc-by', 'odbl', 'dss2'}
NEVER_COPIED = {'logo', 'crew-patch'}
IMAGE_KINDS = {'hero', 'mission-patch', 'launch', 'destination', 'discovery', 'diagram', 'historical',
               'event', 'breakup-diagram', 'orbit-map', 'pixel-art'}


# ------------------------------------------------------------------------------------------------- 1. acquire
def acquire(refresh: bool) -> dict:
    manifest_path = OUT / 'manifest.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {}
    for rel, url in FILES.items():
        path = RAW / rel
        if refresh or not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            req = urllib.request.Request(url, headers={'User-Agent': 'kepler-star-map-importer'})
            with urllib.request.urlopen(req, timeout=300) as r:
                path.write_bytes(r.read())
            manifest[rel] = {'url': url, 'retrieved': date.today().isoformat()}
        data = path.read_bytes()
        entry = manifest.setdefault(rel, {'url': url, 'retrieved': date.today().isoformat()})
        entry.update(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
        if rel.endswith('.tsv'):
            entry['rows'] = sum(1 for line in data.decode('utf-8', 'replace').splitlines() if not line.startswith('#'))
            stamp = re.search(r'# Updated (.+)', data[:4000].decode('utf-8', 'replace'))
            entry['source_updated'] = stamp.group(1).strip() if stamp else None
    return manifest


def read_gcat(name: str) -> pd.DataFrame:
    df = pd.read_csv(RAW / 'gcat' / f'{name}.tsv', sep='\t', comment=None, dtype=str, quoting=3, skiprows=[1])
    df.columns = [c.lstrip('#') for c in df.columns]
    return df.apply(lambda c: c.str.strip()).replace({'-': None, '': None})


# ----------------------------------------------------------------------------------------------- 2. normalise
MONTHS = {m: i for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov',
                                      'Dec'], start=1)}


def iso_date(value) -> tuple[str | None, bool]:
    """A GCAT date ('1977 Sep  5 1748?') as ISO, to the day given, and whether GCAT marks it uncertain."""
    if not isinstance(value, str):
        return None, False
    parts = value.split()
    uncertain = value.endswith('?')
    if not parts or not parts[0].isdigit():
        return None, uncertain
    out = parts[0]
    if len(parts) > 1 and parts[1][:3] in MONTHS:
        out += f'-{MONTHS[parts[1][:3]]:02d}'
        if len(parts) > 2 and parts[2].rstrip('?').isdigit():
            out += f'-{int(parts[2].rstrip("?")):02d}'
    return out, uncertain


def number(value) -> float | None:
    """A GCAT number; a trailing '?' (uncertain) is kept out of the value: the record's note says so."""
    if not isinstance(value, str):
        return None
    v = value.rstrip('?')
    return float(v) if re.fullmatch(r'-?[\d.]+', v) else None


def cospar(piece) -> str | None:
    """A GCAT piece designation as a COSPAR ID when it has the modern form (1977-084A); older ones stay None."""
    return piece if isinstance(piece, str) and re.fullmatch(r'\d{4}-\d{3}[A-Z]{1,3}', piece) else None


def state_names(orgs: pd.DataFrame) -> dict:
    states = orgs[orgs.Code == orgs.StateCode]
    return {r.Code: r.ShortEName or r.ShortName for r in states.itertuples()}


# ------------------------------------------------------------------------------------------ 3. select, build
def craft_record(row, states: dict, where: str, landers: dict, reason: str | None) -> dict:
    launched, l_unc = iso_date(row.LDate)
    ended, e_unc = iso_date(row.DDate)
    rec = {
        'id': f'gcat:{row.JCAT}',
        'name': row.Name, 'other_name': row.PLName if row.PLName and row.PLName != row.Name else None,
        'state': row.State, 'country': states.get(row.State, row.State),
        'owners': (row.Owner or '').split('/') if row.Owner else [],
        'launched': launched, 'launched_uncertain': l_unc,
        'ended': ended, 'ended_uncertain': e_unc,
        'status_code': row.Status, 'status': STATUS.get(row.Status, row.Status),
        'where': where, 'destination': row.Dest if where == 'beyond Earth orbit' else None,
        'mass_kg': (number(row.Mass) or None),   # GCAT writes 0 when the mass is unknown
        'ids': {k: v for k, v in {'gcat': row.JCAT, 'cospar': cospar(row.Piece),
                                  'norad': row.Satcat if row.Satcat and row.Satcat.isdigit() else None}.items() if v},
        'why': reason, 'sources': ['gcat'],
    }
    if row.JCAT in landers:
        rec['landed'] = landers[row.JCAT]
    return rec


# deepcat destinations that are places (the Moon, the Sun-Earth Lagrange points); its others are HCO (on to the
# Sun, where hcocat takes over), a parent's id, where a capsule came down on Earth, or codes not yet explained here.
DEEP_PLACES = {'Luna', 'SEL1', 'SEL2'}
JCAT_ID = re.compile(r'^[A-Z]\d{5}$')


def visits(deep_row, hco_rows) -> list[dict]:
    """Where a craft went, in order: its Earth-centred phase's place, then each heliocentric leg's destination."""
    out: list[dict] = []
    if deep_row.Dest in DEEP_PLACES:
        out.append({'to': deep_row.Dest})
    for r in hco_rows:
        if not r.Dest or r.Dest == 'HCO' or (out and out[-1]['to'] == r.Dest):
            continue   # cruising round the Sun, or another phase at the same target (Rosetta at 67P)
        when, unc = iso_date(r.DDate)
        leg = {'to': r.Dest, 'date': when, 'date_uncertain': unc}
        if r.Status == 'EAO':
            leg['attached'] = True
        out.append(leg)
    return out


def build_craft(deep, sat, landercat, states, hco=None) -> list[dict]:
    landers = {}
    for r in landercat.itertuples():
        when, unc = iso_date(r.LandDate)
        landers[r.JCAT] = {'world': r.World, 'site': r.LSite, 'date': when, 'date_uncertain': unc,
                           'lat': number(r.Lat), 'lon': number(r.Lon),
                           'position_uncertain': any(str(v).endswith('?') for v in (r.Lat, r.Lon)),
                           'note': r.Comment}
    legs: dict[str, list] = {}
    if hco is not None:
        for r in hco.itertuples():
            legs.setdefault(r.JCAT, []).append(r)
    out = []
    for r in deep[deep.Type.str.startswith('P')].itertuples():
        rec = craft_record(r, states, 'beyond Earth orbit', landers, None)
        if r.Parent and JCAT_ID.match(r.Parent):
            rec['carried_by'] = f'gcat:{r.Parent}'
        went = visits(r, legs.get(r.JCAT, []))
        if went:
            rec['visits'] = went
        out.append(rec)
    deep_cospar = {c['ids'].get('cospar') for c in out}
    for r in sat[sat.JCAT.isin(SELECTED)].itertuples():
        if cospar(r.Piece) in deep_cospar:
            continue
        out.append(craft_record(r, states, 'Earth orbit', landers, SELECTED[r.JCAT]))
    missing = set(SELECTED) - set(sat.JCAT)
    if missing:
        sys.exit(f'selected GCAT ids not in satcat (renamed upstream?): {sorted(missing)}')
    return sorted(out, key=lambda c: (c['launched'] or '9999', c['id']))


# ------------------------------------------------------------------------------------------ 4. cross-reference
def map_craft() -> list[dict]:
    """The craft the map draws today: Horizons id and name (fetch_spacecraft.py), NSSDCA id (craft-facts.js, eggs only)."""
    sys.path.insert(0, str(ROOT / 'scripts' / 'starmap'))
    from fetch_spacecraft import OTHERS, SPACECRAFT
    facts_js = (ROOT / 'web' / 'data' / 'craft-facts.js').read_text(encoding='utf-8')
    facts = json.loads(facts_js[facts_js.index('{'):facts_js.rindex('}') + 1])['craft']
    return [{'horizons': h, 'name': name, 'nssdca': (facts.get(name) or {}).get('id')}
            for h, name, *_ in SPACECRAFT] + [   # HX-2's other explorers: joined where NASA's catalogue has a record
        {'horizons': h, 'name': name, 'nssdca': (facts.get(name) or {}).get('id')} for h, name, *_ in OTHERS]


def norm(name: str | None) -> str:
    return re.sub(r'[^a-z0-9]', '', (name or '').lower().replace('space telescope', ''))


def cross_reference(craft: list[dict], sat: pd.DataFrame) -> list[dict]:
    """Merge on identifiers only; a name-only match is queued for a person (the plan's deduplication rules)."""
    by_cospar = {c['ids'].get('cospar'): c for c in craft if c['ids'].get('cospar')}
    queue = []
    for m in map_craft():
        hit = by_cospar.get(m['nssdca']) if m['nssdca'] else None
        if hit:
            hit['ids'].update(nssdca=m['nssdca'], horizons=m['horizons'])
            continue
        names = [c for c in craft if norm(m['name']) in {norm(c['name']), norm(c['other_name'])}]
        queue.append({'map_craft': m['name'], 'horizons': m['horizons'],
                      'candidates': [{'id': c['id'], 'name': c['name'], 'launched': c['launched']} for c in names],
                      'why': 'name match only: a person confirms before the ids are joined' if names else
                             'no candidate in GCAT beyond Earth orbit or in the selection'})
    # Same name, different objects (GCAT's "Kepler" payloads include a Canadian company's satellites): noted on
    # the craft, so nothing downstream ever joins records by name.
    payload_names = sat[sat.Type.str.startswith('P')].Name.str.lower().value_counts()
    for c in craft:
        others = int(payload_names.get((c['name'] or '').lower(), 0)) - (c['where'] == 'Earth orbit')
        if others > 0:
            c['shares_name_with'] = others
    return queue


# ----------------------------------------------------------------------------------------------- debris events
def odpo_events() -> dict:
    """Each event page of NASA ODPO's History of On-orbit Satellite Fragmentations, by COSPAR ID."""
    txt = RAW / 'odpo' / 'HOOSF_16e.txt'
    if not txt.exists():
        subprocess.run(['pdftotext', '-layout', str(RAW / 'odpo' / 'HOOSF_16e.pdf'), str(txt)], check=True)
    lines = txt.read_text(encoding='utf-8', errors='replace').splitlines()
    events: dict[str, dict] = {}
    for i, line in enumerate(lines):
        if not line.startswith('SATELLITE DATA'):
            continue
        head = next((lines[j] for j in range(i - 1, max(i - 6, -1), -1) if lines[j].strip()), '')
        m = re.match(r'^(.+?)\s{2,}(\d{4}-\d{3}[A-Z]{1,3})\s+(\d+)\s*$', head)
        if not m:
            continue
        page = '\n'.join(lines[i:i + 60])
        page = page[page.find('EVENT DATA'):] if 'EVENT DATA' in page else ''   # not the launch date above it
        when = re.search(r'DATE:\s*(\d{1,2}) ([A-Z][a-z]{2})[a-z]*\.? (\d{4})', page)
        cause = re.search(r'ASSESSED CAUSE:\s*(\S.*?)\s*$', page, re.MULTILINE)
        alt = re.search(r'ALTITUDE:\s*(\d+(?:\.\d+)?)\.? km', page)
        events.setdefault(m.group(2), {'name': m.group(1).strip(), 'cospar': m.group(2), 'norad': m.group(3),
                                       'date': f'{when.group(3)}-{MONTHS[when.group(2)]:02d}-{int(when.group(1)):02d}'
                                       if when and when.group(2) in MONTHS else None,
                                       'cause': cause.group(1).strip() if cause else None,
                                       'altitude_km': float(alt.group(1)) if alt else None})
    return events


def build_debris(sat: pd.DataFrame, odpo: dict) -> tuple[list[dict], list[dict]]:
    debris = sat[sat.Type.str.startswith('D')]
    counts = debris.groupby('Parent').Status.agg(total='size', in_orbit=lambda s: int(s.isin(['O', 'OX']).sum()))
    rows = sat.set_index('JCAT')
    out = []
    for tier, jcat, kind, why in DEBRIS:
        r = rows.loc[jcat]
        c = counts.loc[jcat] if jcat in counts.index else None
        ev = odpo.get(cospar(r.Piece) or '')
        ended, _ = iso_date(r.DDate)
        out.append({'tier': tier, 'kind': kind, 'object': f'gcat:{jcat}', 'name': r.Name, 'state': r.State,
                    'launched': iso_date(r.LDate)[0], 'reentered': ended,
                    'fragments_catalogued': int(c.total) if c is not None else 0,
                    'fragments_in_orbit': int(c.in_orbit) if c is not None else 0,
                    'odpo': ev, 'why': why, 'review': 'draft',
                    'sources': ['gcat'] + (['nasa-odpo'] if ev else [])})
    # Tier B, chosen by the data: the largest other breakups by catalogued fragments.
    chosen = {jcat for _, jcat, *_ in DEBRIS}
    largest = []
    for jcat, c in counts.sort_values('total', ascending=False).iterrows():
        if jcat in chosen or jcat not in rows.index:
            continue
        r = rows.loc[jcat]
        largest.append({'tier': 'B', 'object': f'gcat:{jcat}', 'name': r.Name, 'state': r.State,
                        'launched': iso_date(r.LDate)[0], 'fragments_catalogued': int(c.total),
                        'fragments_in_orbit': int(c.in_orbit), 'odpo': odpo.get(cospar(r.Piece) or ''),
                        'sources': ['gcat']})
        if len(largest) == 10:
            break
    return out, largest


# ------------------------------------------------------------------------------------------------- programmes
def build_programmes(craft: list[dict], sat: pd.DataFrame, states: dict) -> list[dict]:
    pay = sat[sat.Type.str.startswith('P')]
    out = []
    for state, n in pd.Series([c['state'] for c in craft if c['where'] == 'beyond Earth orbit']).value_counts().items():
        first = pay[pay.State == state].iloc[0] if (pay.State == state).any() else None
        deep_first = min((c for c in craft if c['state'] == state and c['where'] == 'beyond Earth orbit'),
                         key=lambda c: c['launched'] or '9999')
        out.append({'state': state, 'name': states.get(state, state), 'craft_beyond_earth_orbit': int(n),
                    'first_satellite_owned': None if first is None else
                    {'id': f'gcat:{first.JCAT}', 'name': first.Name, 'launched': iso_date(first.LDate)[0]},
                    'first_beyond_earth_orbit': {'id': deep_first['id'], 'name': deep_first['name'],
                                                 'launched': deep_first['launched']},
                    'sources': ['gcat']})
    return out


# ------------------------------------------------------------------------------------------------------ images
def check_images(images: list[dict], craft_ids: set[str]) -> list[str]:
    """The registry's rules (HUMAN_EXPLORATION.md, image licensing): returns every broken rule."""
    errors = []
    seen = set()
    for im in images:
        iid = im.get('id', '?')
        if iid in seen:
            errors.append(f'{iid}: duplicate id')
        seen.add(iid)
        for key in ('id', 'subject', 'kind', 'source_url', 'owner', 'credit', 'licence', 'retrieved', 'use'):
            if not im.get(key):
                errors.append(f'{iid}: missing {key}')
        if im.get('kind') not in IMAGE_KINDS:
            errors.append(f'{iid}: unknown kind {im.get("kind")}')
        if im.get('copied') and im.get('licence') not in COPY_ALLOWED:
            errors.append(f'{iid}: copied, but {im.get("licence")} does not allow it (link it instead)')
        if im.get('copied') and (im.get('kind') in NEVER_COPIED or im.get('restricted') in NEVER_COPIED):
            errors.append(f'{iid}: logos and crew patches are never copied')
        if im.get('use') not in {'show', 'reference', 'show-and-reference'}:
            errors.append(f'{iid}: use must be show, reference or show-and-reference')
        if im.get('kind') == 'pixel-art':
            for key in ('based_on', 'facts_from', 'renderer', 'generated'):
                if not im.get(key):
                    errors.append(f'{iid}: pixel art needs {key}')
        if str(im.get('subject', '')).startswith('gcat:') and im['subject'] not in craft_ids:
            errors.append(f'{iid}: subject {im["subject"]} is not a known craft')
    return errors


def schema_errors(craft: list[dict], events: list[dict], images: list[dict]) -> list[str]:
    """Every record against its schema in knowledge/schema/ (craft, debris-event, image), as the store checks its own."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import kb
    errors: list[str] = []
    for schema, records, key in (('craft', craft, 'id'), ('debris-event', events, 'object'), ('image', images, 'id')):
        v = kb.validator(schema)
        for r in records:
            errors += kb._errors(v, r, f'{schema} {r.get(key, "?")}')
    return errors


# --------------------------------------------------------------------------------------------------------- main
def write(name: str, data) -> None:
    (OUT / name).write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--refresh', action='store_true', help='download every source again')
    args = parser.parse_args(argv)
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = acquire(args.refresh)
    sat, deep, landercat = read_gcat('satcat'), read_gcat('deepcat'), read_gcat('landercat')
    states = state_names(read_gcat('orgs'))
    craft = build_craft(deep, sat, landercat, states, read_gcat('hcocat'))
    queue = cross_reference(craft, sat)
    events, largest = build_debris(sat, odpo_events())
    programmes = build_programmes(craft, sat, states)
    images_path = OUT / 'images.json'
    images = json.loads(images_path.read_text(encoding='utf-8')) if images_path.exists() else []
    errors = check_images(images, {c['id'] for c in craft}) + schema_errors(craft, events + largest, images)
    if errors:   # nothing is written: a bad record stops the import (the knowledge store's rule)
        sys.exit('the import is refused:\n  ' + '\n  '.join(errors[:40]))
    stamp = {'generated': date.today().isoformat(), 'credit': CREDIT_GCAT}
    write('manifest.json', manifest)
    write('craft.json', {**stamp, 'craft': craft})
    write('programmes.json', {**stamp, 'programmes': programmes})
    write('debris_events.json', {**stamp, 'events': events, 'largest_other_breakups': largest})
    write('review_queue.json', {'generated': stamp['generated'], 'items': queue})
    if not images_path.exists():
        write('images.json', [])
    deep_n = sum(c['where'] == 'beyond Earth orbit' for c in craft)
    print(f'{len(craft)} craft ({deep_n} beyond Earth orbit, {len(craft) - deep_n} selected in Earth orbit) from '
          f'{len(programmes)} programmes; {len(events)} debris events + {len(largest)} largest other breakups; '
          f'{len(queue)} items for review; {len(images)} images')


if __name__ == '__main__':
    main()
