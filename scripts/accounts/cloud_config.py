"""Write web/cloud.local.js for the cloud prototype (branch cloud-prototype; local only, git-ignored).

    .venv\\Scripts\\python scripts\\accounts\\cloud_config.py     # after `npx supabase@2.122.1 start`

The page (web/src/49j-cloud.js, opened with ?cloud) reads the local backend's address and its public anon key from
this file. The anon key is safe in a browser (row-level security decides what it can do), but it is still kept
out of git, and this script never prints it. The service-role key is never written anywhere the page can read.
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'web' / 'cloud.local.js'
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
    return {'url': pairs.get('API_URL', ''), 'anonKey': pairs.get('ANON_KEY', '')}


def main() -> None:
    cfg = status()
    if not LOCAL.match(cfg['url']) or not cfg['anonKey']:
        sys.exit('Refused: the prototype only ever talks to a local backend (127.0.0.1 or localhost).')
    OUT.write_text('// Local only, git-ignored: written by scripts/accounts/cloud_config.py. Do not commit.\n'
                   f'window.KEPLER_CLOUD = {json.dumps(cfg)};\n', encoding='utf-8', newline='\n')
    print(f'Wrote {OUT.relative_to(ROOT)} for {cfg["url"]} (the key is not shown).')


if __name__ == '__main__':
    main()
