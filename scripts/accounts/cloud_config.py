"""Write web/cloud.local.js for the cloud prototype (branch cloud-prototype; local only, git-ignored).

    .venv\\Scripts\\python scripts\\accounts\\cloud_config.py     # after `npx supabase@2.122.1 start`
    .venv\\Scripts\\python scripts\\accounts\\cloud_config.py --project <ref> [--mode staging|production]

With --project, the public anon key is read from .secrets/cloud-<ref>.anon (the user saves it there from the
project's dashboard; never typed into chat), checked to be the public key and never a service key, and written to
web/cloud.js with the project's https address and its mode; web/index.html's security policy gains exactly that
address, and a <meta name="kepler-cloud"> tag switches accounts on without ?cloud (A-03). The local file says
mode "local" and still needs ?cloud.

The page (web/src/49j-cloud.js, opened with ?cloud) reads the local backend's address and its public anon key from
this file. The anon key is safe in a browser (row-level security decides what it can do), but it is still kept
out of git, and this script never prints it. The service-role key is never written anywhere the page can read.
"""

import base64
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'web' / 'cloud.local.js'
CLOUD_OUT = ROOT / 'web' / 'cloud.js'
INDEX = ROOT / 'web' / 'index.html'
SECRETS = ROOT / '.secrets'
REF = re.compile(r'^[a-z0-9]{20}$')
MODES = ('staging', 'production')
META = '<meta name="kepler-cloud" content="on">'
LOCAL = re.compile(r'^http://(127\.0\.0\.1|localhost):\d+$')


def status() -> dict:
    npx = shutil.which('npx')
    if npx is None:
        sys.exit('npx (Node.js) is not installed.')
    out = subprocess.run([npx, 'supabase@2.122.1', 'status', '-o', 'env'], cwd=ROOT, capture_output=True, text=True,
                         check=False)
    if out.returncode != 0:
        sys.exit('Supabase is not running: start it with `npx supabase@2.122.1 start` (Docker Desktop first).')
    pairs = dict(re.findall(r'^([A-Z_]+)="?([^"\n]*)"?$', out.stdout, re.MULTILINE))
    return {'url': pairs.get('API_URL', ''), 'anonKey': pairs.get('ANON_KEY', ''), 'mode': 'local'}


def key_is_public(key: str) -> bool:
    """True only for a project's public key: a JWT whose role is anon, or a new-style publishable key."""
    if key.startswith('sb_publishable_'):
        return True
    if key.startswith('sb_secret_'):
        return False
    parts = key.split('.')
    if len(parts) != 3:
        return False
    try:
        claims = json.loads(base64.urlsafe_b64decode(parts[1] + '=' * (-len(parts[1]) % 4)))
    except ValueError:
        return False
    return isinstance(claims, dict) and claims.get('role') == 'anon'


def with_connect(html: str, url: str) -> str:
    """index.html's policy with url added to connect-src (once)."""
    m = re.search(r'connect-src ([^;]*);', html)
    if not m:
        raise ValueError('index.html has no connect-src')
    if url in m.group(1).split():
        return html
    return html[:m.end(1)] + ' ' + url + html[m.end(1):]


def with_meta(html: str) -> str:
    """index.html with the tag that switches accounts on for every visitor (once, after the policy tag)."""
    if META in html:
        return html
    m = re.search(r'<meta http-equiv="Content-Security-Policy"[^>]*>', html)
    if not m:
        raise ValueError('index.html has no Content-Security-Policy tag')
    return html[:m.end()] + '\n  ' + META + html[m.end():]


def project(ref: str, mode: str = 'staging') -> None:
    if not REF.match(ref):
        sys.exit('A project ref is 20 lowercase letters and digits (the id in the project URL).')
    path = SECRETS / f'cloud-{ref}.anon'
    if not path.exists():
        sys.exit(f'Save the project\'s public anon key in {path.relative_to(ROOT)} first (from its dashboard).')
    key = path.read_text(encoding='utf-8').strip()
    if not key_is_public(key):
        sys.exit('Refused: that is not the public anon key (a service key must never reach the page).')
    url = f'https://{ref}.supabase.co'
    CLOUD_OUT.write_text('// Written by scripts/accounts/cloud_config.py --project: the public address and anon key only.\n'
                         f'window.KEPLER_CLOUD = {json.dumps({"url": url, "anonKey": key, "mode": mode})};\n', encoding='utf-8', newline='\n')
    INDEX.write_text(with_meta(with_connect(INDEX.read_text(encoding='utf-8'), url)), encoding='utf-8', newline='\n')
    print(f'Wrote {CLOUD_OUT.relative_to(ROOT)} for {url} and allowed it in index.html (the key is not shown).')


def main() -> None:
    args = sys.argv[1:]
    if args[:1] == ['--project'] and len(args) in (2, 4):
        mode = args[3] if len(args) == 4 and args[2] == '--mode' else 'staging'
        if mode not in MODES:
            sys.exit('The mode is staging or production.')
        project(args[1], mode)
        return
    cfg = status()
    if not LOCAL.match(cfg['url']) or not cfg['anonKey']:
        sys.exit('Refused: the prototype only ever talks to a local backend (127.0.0.1 or localhost).')
    OUT.write_text('// Local only, git-ignored: written by scripts/accounts/cloud_config.py. Do not commit.\n'
                   f'window.KEPLER_CLOUD = {json.dumps(cfg)};\n', encoding='utf-8', newline='\n')
    print(f'Wrote {OUT.relative_to(ROOT)} for {cfg["url"]} (the key is not shown).')


if __name__ == '__main__':
    main()
