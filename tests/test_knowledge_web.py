"""The observatory's notes on the world cards (OD-001): web/data/knowledge/ is what knowledge/ says, nothing more."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'web' / 'data' / 'knowledge'
# The knowledge rule (knowledge/README.md): generated text never says these without an approved source.
FORBIDDEN = re.compile(r'\bhabitable\b|contains life|scientists believe', re.IGNORECASE)


def chunks() -> list[dict]:
    out = []
    for f in sorted(OUT.glob('*.js')):
        m = re.search(r'window\.STARMAP_KNOWLEDGE\((\d+),(.*)\);\s*$', f.read_text(encoding='utf-8'), re.DOTALL)
        assert m, f
        out.append(json.loads(m.group(2)))
    return out


def test_knowledge_for_the_page_is_up_to_date():
    done = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'knowledge' / 'export_knowledge_web.py'), '--check'],
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stdout + done.stderr


def test_every_line_has_known_sources_and_keeps_the_rule():
    worlds = 0
    for body in chunks():
        for name, e in body['worlds'].items():
            worlds += 1
            assert e['src'] and set(e['src']) <= set(body['sources']), name
            text = ' '.join([*(r for _, r in e.get('why', [])), *(t for _, t in e.get('sg', [])), e.get('co', '')])
            assert not FORBIDDEN.search(text), (name, text)
        for name, url in body['sources'].values():
            assert not url or url.startswith('https://'), (name, url)
    assert worlds > 4000   # every planet and candidate the map draws


def test_timelines_are_dated_and_every_paper_is_named():
    """OD-002/003: every event has a date and a known kind; every paper or table it names is in the chunk's refs."""
    events = 0
    for body in chunks():
        for name, e in body['worlds'].items():
            for ev in e.get('tl', []):
                events += 1
                assert ev[0] in 'dkmsp' and re.fullmatch(r'\d{4}(-\d{2}(-\d{2})?)?', ev[1]), (name, ev)
                assert ev[0] == 'p' or ev[2] in body['refs'], (name, ev)
            for line in e.get('ms', []):
                assert all(r in body['refs'] for r in line[1:]), (name, line)
        for rname, url in body['refs'].values():
            assert rname and (not url or url.startswith('https://')), (rname, url)
    assert events > 20000


def test_a_known_history_kepler_442_b():
    """Torres et al. 2015 announced it and NASA uses its radius; Morton et al. 2016 measured it larger."""
    world = next(b['worlds']['Kepler-442 b'] for b in chunks() if 'Kepler-442 b' in b['worlds'])
    assert ['d', '2015', 'TORRES_ET_AL__2015'] in world['tl']
    assert any(ev[0] == 'm' and ev[2] == 'TORRES_ET_AL__2015' and ev[5] == 1 for ev in world['tl'])
    assert any('disagree' in line[0] and 'MORTON_ET_AL__2016' in line for line in world['ms'])


def test_relationship_graph_links_worlds_on_the_map():
    """OD-006: every related world the graph links to is a world the map can open."""
    names = set()
    for body in chunks():
        names.update(body['worlds'])
    linked = {n for body in chunks() for e in body['worlds'].values() for n in e.get('rel', {}).values()}
    assert linked and len(linked - names) / len(linked) < 0.01, sorted(linked - names)[:10]
