"""Build web/starmap.js from the readable parts in web/src/.

    .venv\\Scripts\\python scripts\\starmap\\build_web.py            # write web/starmap.js
    .venv\\Scripts\\python scripts\\starmap\\build_web.py --check    # exit 1 if web/starmap.js is out of date (CI)

The page loads one classic script so it also works opened straight from disk (file://), where
ES modules are blocked. The parts are plain top-level JavaScript, joined in file-name order inside
one function scope (shared variables, nothing leaks to the page), behind the clickjacking guard.
Edit web/src/*.js, then run this script; tests fail if the two drift apart. It also stamps the version
(the first HISTORY entry in web/src/00-version.js) on index.html's script and stylesheet links (starmap.js?v=1.0.0), so browsers
fetch fresh files after a release instead of an old cached copy.
"""

import argparse
import json
import re
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'web' / 'src'
OUT = ROOT / 'web' / 'starmap.js'
INDEX = ROOT / 'web' / 'index.html'
DATA = ROOT / 'web' / 'data' / 'systems.js'

HEADER = """// Kepler Star Map: pixel map of the Kepler field + pixel-art star systems.
// Data comes from data/systems.js (scripts/starmap/export_starmap.py). Everything is drawn
// procedurally on two small canvases, so a system costs a few numbers, not an image.
// Built by scripts/starmap/build_web.py from web/src/*.js: edit those, not this file.
(function () {
  'use strict';

  // Clickjacking guard. GitHub Pages can't send frame-ancestors / X-Frame-Options headers, and
  // browsers block a framed page from navigating the top window without a click. So inside another
  // site's frame, replace the page with a single link that opens the real one, and stop here.
  if (window.top !== window.self) {
    const link = document.createElement('a');
    link.href = window.location.href;
    link.target = '_top';
    link.rel = 'noopener';
    link.textContent = 'Open the Kepler Star Map ↗';
    document.body.replaceChildren(link);
    return;
  }
"""
FOOTER = '})();\n'


def indent(text):
    return ''.join(('  ' + line if line.strip() else line) for line in text.splitlines(keepends=True))


def build():
    parts = sorted(SRC.glob('*.js'))
    if not parts:
        sys.exit(f'No parts in {SRC}')
    body = '\n'.join(indent(p.read_text(encoding='utf-8').rstrip('\n') + '\n') for p in parts)
    return HEADER + '\n' + body + FOOTER


def version():
    m = re.search(r"^  \{ v: '(\d+\.\d+\.\d+(?:\.\d+)*)'", (SRC / '00-version.js').read_text(encoding='utf-8'), re.MULTILINE)
    if not m:
        sys.exit('No version in HISTORY in web/src/00-version.js')
    return m[1]


def stamp(html, v):
    """index.html with the version on its own script and stylesheet links, and the spotlight chips written in."""
    html = re.sub(r'((?:src|href)="(?:starmap\.js|style\.css|loading\.js))(?:\?v=[\d.]+)?"', rf'\1?v={v}"', html)
    return with_chips(html)


def spotlight():
    """The spotlight systems in web/data/systems.js, in the page's order (00-data.js sorts them, numbers as numbers)."""
    text = DATA.read_text(encoding='utf-8')
    names = json.loads(text[text.index('{'):text.rindex('}') + 1])['spotlight']
    return sorted(names, key=lambda n: [int(p) if p.isdigit() else p.lower() for p in re.split(r'(\d+)', n)])


def with_chips(html):
    """The quick-pick chips written into index.html, so the page has its final height before the script runs
    (they used to be added by 50-wiring.js and pushed everything below them down: NAV-014)."""
    nl = '\r\n' if '\r\n' in html else '\n'
    buttons = ''.join(f'{nl}    <button type="button" class="chip" data-name="{escape(n)}">{escape(n)}</button>' for n in spotlight())
    out, n = re.subn(r'(<div id="chips"[^>]*>).*?(</div>)', lambda m: m[1] + buttons + nl + '  ' + m[2], html, count=1, flags=re.DOTALL)
    if n != 1:
        sys.exit('web/index.html has no <div id="chips">')
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--check', action='store_true', help='fail if web/starmap.js is out of date')
    args = parser.parse_args()
    js = build()
    if args.check:
        if OUT.read_text(encoding='utf-8') != js:
            sys.exit('web/starmap.js is out of date: run scripts/starmap/build_web.py')
        html = INDEX.read_bytes().decode('utf-8')
        if stamp(html, version()) != html:
            sys.exit('web/index.html is not stamped (version links, spotlight chips): run scripts/starmap/build_web.py')
        print('web/starmap.js is up to date')
        return
    OUT.write_text(js, encoding='utf-8', newline='\n')
    html = INDEX.read_bytes().decode('utf-8')   # bytes: keep the file's own line endings
    INDEX.write_bytes(stamp(html, version()).encode('utf-8'))
    print(f'Built {OUT.relative_to(ROOT)} from {len(list(SRC.glob("*.js")))} parts ({len(js) / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
