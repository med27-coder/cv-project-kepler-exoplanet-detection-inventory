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
