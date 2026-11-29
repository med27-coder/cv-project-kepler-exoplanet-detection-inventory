"""World intelligence, computed only from the map's exported NASA data (Knowledge Foundations, KF-006 to KF-009).

Every function here is deterministic: the same data gives the same output, and nothing is invented. Each output
names the source ids (knowledge/sources/registry.json) it was computed from, so a reader can trace it.

- similar_by():     the closest confirmed worlds by radius, orbit, temperature, mass and star type (KF-006)
- esi():            the Earth Similarity Index from radius and starlight (Schulze-Makuch et al. 2011)
- significance():   why a world matters, as scored classes with a computed reason (KF-007)
- star_gazer_notes(): explorer, science, discovery and historical notes from the numbers and the scores (KF-008)
- giant_class() / colossus_review(): Colossus's giant-planet layer and comparisons (KF-009)
- questions():      data-only answers to the researchers' question menu
"""

import bisect
import math
from typing import Any, TypeGuard

import numpy as np

EARTH, NEPTUNE, JUPITER = 1.0, 3.88, 11.21           # radii in Earth radii
JUPITER_MASS = 317.8                                  # Earth masses
GIANT = 6.0                                           # Kepler's Jupiter-size class starts here (Batalha et al. 2013)
NUMBERS = ['nasa-exoplanet-archive', 'kepler-koi-cumulative']
ESI_SOURCE = 'schulze-makuch-2011'
STAR_GAZER, COLOSSUS = 'star-gazer-v3', 'colossus'
SIMILAR_BY = {'radius': 'radius', 'orbit': 'period', 'temperature': 'teq', 'mass': 'mass', 'star': 'teff'}


def _pos(v: Any) -> TypeGuard[float]:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0


def everything(systems: dict) -> list[dict]:
    """Every planet (any status) with its star's values, flattened."""
    out = []
    for name, d in systems.items():
        for p in d.get('planets', []):
            out.append({**p, 'system': name, 'teff': d.get('teff'), 'srad': d.get('srad'),
                        'n_planets': len(d.get('planets', [])), 'circumbinary': bool(d.get('cb'))})
    return out


def _num(p: dict, key: str) -> float | None:
    """The value as a float when it is a positive number, else None."""
    v = p.get(key)
    return float(v) if _pos(v) else None


def esi(p: dict) -> float | None:
    """Surface Earth Similarity Index from radius and starlight (Schulze-Makuch et al. 2011, Astrobiology 11, 1041)."""
    if not _pos(p.get('radius')) or not _pos(p.get('insol')):
        return None
    r, s = p['radius'], p['insol']
    return round(1 - math.sqrt(0.5 * (((s - 1) / (s + 1)) ** 2 + ((r - 1) / (r + 1)) ** 2)), 3)


def _measured_mass(p: dict) -> float | None:
    return p['mass'] if _pos(p.get('mass')) and p.get('mass_kind') != 'estimated' else None


def _value(p: dict, field: str) -> float | None:
    if field == 'mass':
        return _measured_mass(p)
    return p[field] if _pos(p.get(field)) else None


def _log(world: dict, field: str) -> float | None:
    v = _value(world, field)
    return math.log(v) if v is not None else None


class Index:
    """The confirmed worlds, pre-sorted on each value (bisect) and as a numpy array for the combined measure, so
    comparing every world on the map against every confirmed world takes seconds, not minutes."""

    def __init__(self, confirmed: list[dict]):
        self.by: dict = {}
        for field in SIMILAR_BY.values():
            rows = sorted((lv, o['name'], o['system']) for o in confirmed if (lv := _log(o, field)) is not None)
            self.by[field] = ([r[0] for r in rows], rows)
        keyed = [(o['name'], k) for o in confirmed if (k := _key(o)) is not None]
        self.names = [n for n, _ in keyed]
        self.keys = np.array([k for _, k in keyed], dtype=float).reshape(-1, 3)


def _key(p: dict) -> tuple[float, float, float] | None:
    r, s, per = _num(p, 'radius'), _num(p, 'insol'), _num(p, 'period')
    if r is None or s is None or per is None:
        return None
    return math.log10(r), math.log10(s), math.log10(per)


def similar_by(world: dict, confirmed: list[dict], n: int = 3, index: Index | None = None) -> dict:
    """{category: [names]}: the n confirmed worlds closest on each value (by ratio), never the world itself or its
    own system. Mass compares measured masses only; 'star' compares the host star's temperature."""
    index = index or Index(confirmed)
    out: dict = {}
    for category, field in SIMILAR_BY.items():
        mine = _log(world, field)
        if mine is None:
            continue
        keys, rows = index.by[field]
        lo = bisect.bisect_left(keys, mine) - 1
        hi = lo + 1
        picked: list[str] = []
        systems = {world['system']}
        while len(picked) < n and (lo >= 0 or hi < len(rows)):
            if hi >= len(rows) or (lo >= 0 and mine - keys[lo] <= keys[hi] - mine):
                row, lo = rows[lo], lo - 1
            else:
                row, hi = rows[hi], hi + 1
            if row[1] != world['name'] and row[2] not in systems:
                picked.append(row[1])
                if field == 'teff':   # one planet per star: the comparison is between stars
                    systems.add(row[2])
        if picked:
            out[category] = picked
    return out


def most_similar(world: dict, confirmed: list[dict], n: int = 5, index: Index | None = None) -> list[str]:
    """Nearest in size, starlight and year length together (equal weights, log scales): the enrich.py measure."""
    index = index or Index(confirmed)
    k = _key(world)
    if k is None or not index.names:
        return []
    dist = np.sqrt(((index.keys - np.array(k)) ** 2).sum(axis=1))
    out: list[str] = []
    for i in np.argsort(dist, kind='stable'):
        if index.names[i] != world['name']:
            out.append(index.names[i])
            if len(out) == n:
                break
    return out


def giant_class(p: dict) -> list[str]:
    """Colossus's giant-planet labels (empty for smaller worlds). Hot/warm/cold by year length, super-Jupiter and
    puffy only from a measured mass."""
    r, per = _num(p, 'radius'), _num(p, 'period')
    if r is None or r < GIANT:
        return []
    labels = ['gas giant']
    if per is not None:
        labels.append('hot Jupiter' if per < 10 else 'warm Jupiter' if per < 200 else 'cold giant')
    m = _measured_mass(p)
    if m is not None and m > 2 * JUPITER_MASS:
        labels.append('super-Jupiter')
    if m is not None and r >= 8 and m < 0.3 * JUPITER_MASS:
        labels.append('puffy world')
    return labels


def _class(name: str, score: int, reason: str, sources: list[str]) -> dict:
    return {'classification': name, 'score': max(0, min(100, score)), 'reason': reason, 'sources': sources}


def significance(world: dict, confirmed: list[dict], facts: dict | None = None) -> dict:
    """{score, classification, reason, all}: the strongest computed reason a world matters. Famous World and
    Research Landmark come only from approved facts tagged 'famous' or 'landmark' in the world's knowledge file."""
    found = []
    e = esi(world)
    r, s, per = _num(world, 'radius'), _num(world, 'insol'), _num(world, 'period')
    if e is not None and r is not None and s is not None and e >= 0.8 and 0.5 <= r <= 1.6:
        found.append(_class('Earth Analog', round(100 * e),
                            f"receives {s:g} x Earth's starlight and is {r:g} x Earth's radius "
                            f'(Earth Similarity Index {e:.2f})', NUMBERS + [ESI_SOURCE]))
    year = world.get('year')
    if world.get('status') == 'confirmed' and isinstance(year, int) and year <= 2011:
        earlier = sum(1 for o in confirmed if isinstance(o.get('year'), int) and o['year'] <= year)
        found.append(_class('Historic Discovery', 70 + 5 * (2011 - year),
                            f'confirmed in {year}: one of the {earlier} planets in Kepler\'s field confirmed by then',
                            NUMBERS))
    if r is not None and r >= GIANT and per is not None and per >= 100:
        giants = [o for o in confirmed if _pos(o.get('radius')) and o['radius'] >= GIANT and _pos(o.get('period'))]
        cold = sum(1 for o in giants if o['period'] >= 100)
        found.append(_class('Rare Giant', 80, f'a giant on a {world["period"]:g}-day orbit: only {cold} of the '
                            f'{len(giants)} confirmed giants here take 100 days or more', NUMBERS))
    if _pos(world.get('period')) and world['period'] < 1:
        found.append(_class('Unusual Orbit', 65, f'a year of {24 * world["period"]:.1f} hours (an ultra-short orbit)',
                            NUMBERS))
    elif _pos(world.get('ecc')) and world['ecc'] >= 0.4:
        found.append(_class('Unusual Orbit', 65, f'an eccentric orbit (eccentricity {world["ecc"]:g})', NUMBERS))
    sg = world.get('sg')
    if world.get('status') == 'candidate' and isinstance(sg, (int, float)) and sg >= 0.9:
        found.append(_class('Interesting Candidate', round(80 * sg),
                            f'Star Gazer gives it {sg:.0%} and NASA has not ruled yet', [STAR_GAZER] + NUMBERS))
    for fact in (facts or {}).get('scientificImportance', []):
        if fact.get('review_status') == 'approved' and fact.get('tag') in ('famous', 'landmark'):
            name = 'Famous World' if fact['tag'] == 'famous' else 'Research Landmark'
            found.append(_class(name, 90, fact['fact'], [fact['source_id']]))
    found.sort(key=lambda c: (-c['score'], c['classification']))
    if not found:
        return {'score': 0, 'classification': None, 'reason': None, 'all': []}
    return {**{k: found[0][k] for k in ('score', 'classification', 'reason')}, 'all': found}


def _starlight(s: float) -> str:
    if 0.5 <= s <= 2:
        return f"This world receives a similar amount of starlight to Earth ({s:g} x)."
    if s > 2:
        return f"This world receives {s:,.0f} x the starlight Earth gets." if s >= 10 else \
            f"This world receives {s:.1f} x the starlight Earth gets."
    return f"This world receives {s:.2f} x the starlight Earth gets: a dim sky."


def _size(r: float) -> str:
    if r < 1.25:
        return 'Earth-size'
    if r < 2:
        return 'a super-Earth'
    if r < GIANT:
        return 'Neptune-size'
    return 'Jupiter-size' if r < 15 else 'larger than Jupiter'


def star_gazer_notes(world: dict, resolutions: dict | None = None) -> dict:
    """{explorer, science, discovery, historical}: Star Gazer's notes, each with its sources. Only present notes."""
    notes = {}
    if _pos(world.get('insol')):
        text = _starlight(world['insol'])
        if _pos(world.get('period')):
            text += f" A year there lasts {world['period']:g} days."
        notes['explorer'] = {'text': text, 'sources': NUMBERS}
    if _pos(world.get('radius')):
        text = f"At {world['radius']:g} x Earth's radius it is {_size(world['radius'])}."
        e = esi(world)
        if e is not None:
            text += f' Its Earth Similarity Index is {e:.2f} (Earth is 1).'
        notes['science'] = {'text': text, 'sources': NUMBERS + ([ESI_SOURCE] if e is not None else [])}
    status, koi = world.get('status'), world.get('koi')
    if status == 'confirmed' and isinstance(world.get('year'), int):
        notes['discovery'] = {'text': f"Confirmed in {world['year']}" + (f', first seen as Kepler candidate {koi}.'
                                                                       if koi and str(koi).startswith('K') else '.'),
                              'sources': NUMBERS}
    elif status == 'candidate':
        notes['discovery'] = {'text': f'Still a Kepler candidate ({koi}): NASA has not ruled on it.', 'sources': NUMBERS}
    sg = world.get('sg')
    if isinstance(sg, (int, float)):
        ruling = (resolutions or {}).get(koi)
        verdict = 'a planet' if world.get('sg_planet') else 'not a planet'
        if ruling:
            right = (ruling[0] == 'confirmed') == bool(world.get('sg_planet'))
            text = (f'I scored it {sg:.0%} ({verdict}); NASA ruled it {ruling[0]} on {ruling[1]}: '
                    + ('I called it right.' if right else 'I called it wrong.'))
        elif status == 'candidate':
            text = f'I score it {sg:.0%}: {verdict} by my threshold. NASA has not ruled yet.'
        else:
            text = f'I score it {sg:.0%}; NASA lists it as {status}.'
        notes['historical'] = {'text': text, 'sources': [STAR_GAZER] + NUMBERS}
    return notes


def giant_index(confirmed: list[dict]) -> Index:
    """The comparison index over confirmed worlds larger than Neptune."""
    return Index([o for o in confirmed if (r := _num(o, 'radius')) is not None and r > NEPTUNE])


def colossus_review(world: dict, confirmed: list[dict], n: int = 3, giants: Index | None = None) -> dict | None:
    """Colossus speaks only on giants (larger than Neptune) and unusual systems; None otherwise."""
    r = _num(world, 'radius')
    lines, sources = [], list(NUMBERS)
    if r is not None and r > NEPTUNE:
        kind = {'confirmed': 'planet', 'candidate': 'candidate'}.get(world.get('status', ''), 'world')
        lines.append(f'This {kind} is {r / NEPTUNE:.1f} x Neptune\'s size ({r / JUPITER:.2f} x Jupiter\'s).')
        labels = giant_class(world)
        if labels:
            lines.append('Class: ' + ', '.join(labels) + '.')
    if world.get('circumbinary'):
        lines.append('Its system circles two stars.')
    if world.get('n_planets', 0) >= 5:
        lines.append(f"Its system has {world['n_planets']} known planets.")
    cg = world.get('cg')
    if isinstance(cg, (int, float)):
        lines.append(f'My giant model gives it {cg:.0%}.')
        sources.append(COLOSSUS)
    if not lines:
        return None
    review = {'text': ' '.join(lines), 'sources': sources}
    if r is not None and r > NEPTUNE:
        giants = giants or giant_index(confirmed)
        review['comparable'] = most_similar(world, [], n, giants) or similar_by(world, [], n, giants).get('radius', [])
    return review


def questions(sig: dict, similar: dict, review: dict | None) -> dict:
    """The question menu (KNOWLEDGE_AND_RESEARCHERS 8), answered from the computed fields only."""
    unusual = [c['reason'] for c in sig['all'] if c['classification'] in ('Unusual Orbit', 'Rare Giant')]
    return {
        'Why does this world matter?': sig['reason'],
        'What makes it unusual?': '; '.join(unusual) or None,
        'Show similar worlds.': similar.get('most') or None,
        'What does Colossus think?': review['text'] if review else None,
    }
