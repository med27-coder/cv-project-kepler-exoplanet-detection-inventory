"""CF-006a: the whole game with accounts, locally in Docker (docker/staging/compose.yml).

    .venv\\Scripts\\python scripts\\accounts\\staging_local.py up       # Supabase + the page in nginx
    .venv\\Scripts\\python scripts\\accounts\\staging_local.py down     # stops the page (Supabase keeps running)

`up` starts Supabase's local containers (if not running), writes web/cloud.local.js (cloud_config.py; the key is
never printed), starts the nginx container on http://127.0.0.1:8080 and checks it answers with its security
headers. Emails (verification, password reset) arrive in Mailpit. Everything listens on this computer only.
Stopping Supabase is left to `npx supabase@2.122.1 stop` (take `manage.py backup` first).
"""

import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COMPOSE = ROOT / 'docker' / 'staging' / 'compose.yml'
PAGE = 'http://127.0.0.1:8080/'
NPX = 'npx.cmd' if sys.platform == 'win32' else 'npx'


def run(*cmd: str) -> None:
    if subprocess.run(cmd, cwd=ROOT, check=False).returncode:
        sys.exit(f'Failed: {" ".join(cmd[:4])}')


def up() -> None:
    if not shutil.which('docker'):
        sys.exit('Docker is not installed (Docker Desktop).')
    if subprocess.run(['docker', 'info'], capture_output=True, check=False).returncode:
        sys.exit('Docker is not running: start Docker Desktop first.')
    status = subprocess.run([NPX, '--yes', 'supabase@2.122.1', 'status'], cwd=ROOT, capture_output=True, check=False)
    if status.returncode:
        run(NPX, '--yes', 'supabase@2.122.1', 'start')
    run(sys.executable, str(ROOT / 'scripts' / 'accounts' / 'cloud_config.py'))
    run('docker', 'compose', '-f', str(COMPOSE), 'up', '-d')
    with urllib.request.urlopen(PAGE, timeout=20) as r:   # our own local container
        if r.headers.get('X-Frame-Options') != 'DENY':
            sys.exit('The page answered without its security headers: check docker/staging/nginx.conf.')
    print(f'Ready: {PAGE}?cloud&landing  (the game with accounts)\n'
          '       http://127.0.0.1:54324  (Mailpit: the emails)\n'
          '       http://127.0.0.1:54323  (Supabase Studio: the database, on this computer only)')


def down() -> None:
    run('docker', 'compose', '-f', str(COMPOSE), 'down')
    print('The page is stopped. Supabase is still running (`npx supabase@2.122.1 stop` after a backup).')


if __name__ == '__main__':
    if sys.argv[1:] == ['up']:
        up()
    elif sys.argv[1:] == ['down']:
        down()
    else:
        sys.exit(__doc__)
