"""The one-week cloud demo (docs/cloud-demo/): secrets, configs, a local rehearsal, and the deploy to AWS.

    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py secrets                 # once: .secrets/demo/secrets.json
    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py rehearse up|test|down    # the whole demo in Docker, here
    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py render --host NAME.duckdns.org --backend 10.20.2.10
    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py deploy --host NAME.duckdns.org --edge EDGE_IP \\
            --backend 10.20.2.10 --key PATH_TO_SSH_KEY [--email ADDRESS_FOR_LETS_ENCRYPT]
    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py tunnel --edge EDGE_IP --backend 10.20.2.10 --key PATH
    .venv\\Scripts\\python scripts\\accounts\\demo_deploy.py preflight --host NAME.duckdns.org --edge EDGE_IP  # demo day
Operations, on AWS (--edge EDGE_IP --key PATH) or on the rehearsal (--rehearsal):
    backup                      every account and its progress, to .secrets/db-backups/
    restore FILE --yes          replace the accounts with a backup (a backup of the current state is made first)
    drill [--yes]               disaster-recovery drill: back up, erase, restore, prove every table identical
    audit [--hours 24]          who signed up, verified, signed in or out, reset a password (never prints emails)

Secrets (the database password, the JWT secret, the anon and service keys) are generated here, kept in
.secrets/demo/ (git-ignored) and never printed. Only the public anon key reaches the page (build/demo/site/cloud.js);
the service key never leaves .secrets/. `render` writes everything into build/demo/ (git-ignored): the backend bundle
(compose files, gateway, roles, migrations, .env), the edge's nginx config, and a copy of web/ configured for the
demo host. The repository's own web/ is never changed.

The rehearsal (deploy/aws/rehearsal/compose.yml) runs the same backend containers on a Docker network with no route
to the internet (internal: true, like the private subnet with its NAT switched off) and the edge's nginx config in
front, with a self-signed certificate for kepler-rehearsal.duckdns.org on https://127.0.0.1 (the browser test maps
the name to this computer). The demo inbox is published on 127.0.0.1:8025 only, standing in for the SSH tunnel.
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import hmac
import http.client
import json
import re
import secrets
import shlex
import shutil
import socket
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cloud_config import key_is_public, with_meta
from manage import NOT_BACKED_UP

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT / 'deploy' / 'aws'
SECRETS_DIR = ROOT / '.secrets' / 'demo'
SECRETS_FILE = SECRETS_DIR / 'secrets.json'
BUILD = ROOT / 'build' / 'demo'
REHEARSAL_HOST = 'kepler-rehearsal.duckdns.org'
HOST = re.compile(r'^[a-z0-9-]{1,63}\.duckdns\.org$')
IPV4 = re.compile(r'^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$')
KEY_DAYS = 60                       # the demo lasts a week; the keys expire soon after
SSH_USER = 'ubuntu'
REMOTE = '/opt/kepler'


# ---- secrets -------------------------------------------------------------------------------------------------
def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


def sign_jwt(claims: dict, secret: str) -> str:
    """An HS256 JWT (the form Supabase's anon and service keys take)."""
    head = b64url(json.dumps({'alg': 'HS256', 'typ': 'JWT'}, separators=(',', ':')).encode())
    body = b64url(json.dumps(claims, separators=(',', ':')).encode())
    sig = hmac.new(secret.encode(), f'{head}.{body}'.encode(), hashlib.sha256).digest()
    return f'{head}.{body}.{b64url(sig)}'


def make_secrets(rotate: bool = False) -> None:
    if SECRETS_FILE.exists() and not rotate:
        sys.exit(f'{SECRETS_FILE.relative_to(ROOT)} exists already (--rotate makes new ones and invalidates the old).')
    jwt_secret = secrets.token_hex(32)
    now = int(time.time())
    exp = now + KEY_DAYS * 86400
    data = {
        'postgres_password': secrets.token_hex(24),
        'jwt_secret': jwt_secret,
        'anon_key': sign_jwt({'role': 'anon', 'iss': 'supabase', 'iat': now, 'exp': exp}, jwt_secret),
        'service_role_key': sign_jwt({'role': 'service_role', 'iss': 'supabase', 'iat': now, 'exp': exp}, jwt_secret),
        'created': dt.datetime.now(dt.UTC).isoformat(timespec='seconds'),
    }
    SECRETS_DIR.mkdir(parents=True, exist_ok=True)
    SECRETS_FILE.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')
    print(f'Wrote {SECRETS_FILE.relative_to(ROOT)} (database password, JWT secret, anon and service keys; not shown). '
          f'The keys expire in {KEY_DAYS} days.')


def load_secrets() -> dict:
    if not SECRETS_FILE.exists():
        sys.exit('No demo secrets yet: run `demo_deploy.py secrets` first.')
    data = json.loads(SECRETS_FILE.read_text(encoding='utf-8'))
    if not key_is_public(data['anon_key']) or key_is_public(data['service_role_key']):
        sys.exit('The demo keys are not what they claim to be: regenerate them with `secrets --rotate`.')
    return data


# ---- render ---------------------------------------------------------------------------------------------------
def check_host(host: str) -> str:
    if not HOST.match(host):
        sys.exit('The host is a DuckDNS name such as keplerstarmap.duckdns.org (lowercase).')
    return host


def check_ip(ip: str) -> str:
    m = IPV4.match(ip)
    if not m or any(int(p) > 255 for p in m.groups()):
        sys.exit(f'Not an IPv4 address: {ip}')
    return ip


def site_csp(html: str, url: str) -> str:
    """index.html's policy, with connect-src set to the demo host only (the local addresses dropped)."""
    m = re.search(r'connect-src ([^;]*);', html)
    if not m:
        raise ValueError('index.html has no connect-src')
    return html[:m.start(1)] + url + html[m.end(1):]


def render_site(host: str, anon_key: str) -> Path:
    site = BUILD / 'site'
    if site.exists():
        shutil.rmtree(site)
    shutil.copytree(ROOT / 'web', site, ignore=shutil.ignore_patterns('cloud.local.js', 'cloud.js', 'src', '.*'))
    url = f'https://{host}'
    (site / 'cloud.js').write_text(
        '// Written by scripts/accounts/demo_deploy.py: the class demo\'s public address and anon key only.\n'
        f'window.KEPLER_CLOUD = {json.dumps({"url": url, "anonKey": anon_key, "mode": "demo"})};\n',
        encoding='utf-8', newline='\n')
    index = site / 'index.html'
    index.write_text(with_meta(site_csp(index.read_text(encoding='utf-8'), url)), encoding='utf-8', newline='\n')
    return site


def render_backend(host: str, gateway_bind: str, sec: dict) -> Path:
    out = BUILD / 'backend'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for name in ('compose.yml', 'compose.server.yml', 'gateway.conf', 'roles.sql', 'apply_migrations.sh'):
        shutil.copy2(DEPLOY / 'backend' / name, out / name)
    shutil.copytree(ROOT / 'supabase' / 'migrations', out / 'migrations')
    env = {
        'POSTGRES_PASSWORD': sec['postgres_password'],
        'JWT_SECRET': sec['jwt_secret'],
        'SITE_URL': f'https://{host}',
        'GATEWAY_BIND': gateway_bind,
    }
    (out / '.env').write_text(''.join(f'{k}={v}\n' for k, v in env.items()), encoding='utf-8', newline='\n')
    return out


def render_edge(host: str, backend: str, cert: str, cert_key: str, root: str) -> Path:
    out = BUILD / 'edge'
    out.mkdir(parents=True, exist_ok=True)
    text = (DEPLOY / 'edge' / 'nginx.conf.tmpl').read_text(encoding='utf-8')
    for k, v in {'HOST': host, 'BACKEND': backend, 'CERT': cert, 'CERT_KEY': cert_key, 'ROOT': root}.items():
        text = text.replace('{{' + k + '}}', v)
    if '{{' in text:
        sys.exit('The edge template has a placeholder this script does not fill.')
    (out / 'kepler.conf').write_text(text, encoding='utf-8', newline='\n')
    shutil.copy2(DEPLOY / 'edge' / 'kepler_proxy.conf', out / 'kepler_proxy.conf')
    return out


def render(host: str, backend_ip: str) -> None:
    host, backend_ip = check_host(host), check_ip(backend_ip)
    sec = load_secrets()
    render_site(host, sec['anon_key'])
    render_backend(host, backend_ip, sec)
    render_edge(host, f'{backend_ip}:8000', f'/etc/letsencrypt/live/{host}/fullchain.pem',
                f'/etc/letsencrypt/live/{host}/privkey.pem', '/var/www/kepler')
    print(f'Rendered build/demo/ for https://{host} (backend gateway {backend_ip}:8000).')


# ---- rehearsal ------------------------------------------------------------------------------------------------
def self_signed(host: str, folder: Path) -> None:
    """A throwaway certificate for the rehearsal (the real server gets one from Let's Encrypt)."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    folder.mkdir(parents=True, exist_ok=True)
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, host)])
    now = dt.datetime.now(dt.UTC)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number()).not_valid_before(now - dt.timedelta(minutes=5))
            .not_valid_after(now + dt.timedelta(days=30))
            .add_extension(x509.SubjectAlternativeName([x509.DNSName(host)]), critical=False)
            .sign(key, hashes.SHA256()))
    (folder / 'fullchain.pem').write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    (folder / 'privkey.pem').write_bytes(key.private_bytes(serialization.Encoding.PEM,
                                                           serialization.PrivateFormat.PKCS8,
                                                           serialization.NoEncryption()))


def compose(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    files = ['-f', str(BUILD / 'backend' / 'compose.yml'), '-f', str(BUILD / 'rehearsal' / 'compose.yml')]
    out = subprocess.run(['docker', 'compose', '--project-name', 'kepler-rehearsal', *files, *args],
                         cwd=BUILD / 'backend', check=False)
    if check and out.returncode:
        sys.exit(f'docker compose {" ".join(args)} failed.')
    return out


def wait_for(url: str, seconds: int = 120) -> None:
    """Until the edge answers on port 80 (its redirect to HTTPS counts as an answer and is not followed)."""
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):  # type: ignore[no-untyped-def]
            return None
    opener = urllib.request.build_opener(NoRedirect)
    end = time.time() + seconds
    while time.time() < end:
        try:
            opener.open(url, timeout=3)
            return
        except urllib.error.HTTPError:
            return
        except OSError:
            time.sleep(2)
    sys.exit(f'{url} did not answer in {seconds} s.')


def rehearse(action: str) -> None:
    if action == 'down':
        if (BUILD / 'rehearsal' / 'compose.yml').exists():
            compose('down', '--volumes')
        print('The rehearsal is stopped and its database erased.')
        return
    if action == 'test':
        env = {'KEPLER_DEMO_HOST': REHEARSAL_HOST, 'KEPLER_DEMO_ADDR': '127.0.0.1',
               'KEPLER_DEMO_MAILPIT': 'http://127.0.0.1:8025', 'KEPLER_DEMO_INSECURE_TLS': '1'}
        import os
        sys.exit(subprocess.run([sys.executable, '-m', 'pytest', '-q', 'tests/test_cloud_demo.py'], cwd=ROOT,
                                env={**os.environ, **env}, check=False).returncode)
    sec = load_secrets()
    render_site(REHEARSAL_HOST, sec['anon_key'])
    render_backend(REHEARSAL_HOST, '127.0.0.1', sec)
    render_edge(REHEARSAL_HOST, 'gateway:8000', '/etc/nginx/tls/fullchain.pem', '/etc/nginx/tls/privkey.pem',
                '/var/www/kepler')
    (BUILD / 'rehearsal').mkdir(parents=True, exist_ok=True)
    shutil.copy2(DEPLOY / 'rehearsal' / 'compose.yml', BUILD / 'rehearsal' / 'compose.yml')
    self_signed(REHEARSAL_HOST, BUILD / 'rehearsal' / 'tls')
    compose('up', '-d', '--wait')
    migrate_local()
    wait_for('http://127.0.0.1/')
    print(f'Rehearsal ready: https://{REHEARSAL_HOST}/ mapped to 127.0.0.1 (self-signed; the browser test maps it).\n'
          '  Demo inbox: http://127.0.0.1:8025  |  tests: demo_deploy.py rehearse test  |  stop: rehearse down')


def migrate_local() -> None:
    files = ['-f', str(BUILD / 'backend' / 'compose.yml'), '-f', str(BUILD / 'rehearsal' / 'compose.yml')]
    out = subprocess.run(['bash', 'apply_migrations.sh', 'docker', 'compose', '--project-name', 'kepler-rehearsal',
                          *files], cwd=BUILD / 'backend', check=False)
    if out.returncode:
        sys.exit('The migrations failed (see above).')


# ---- the real servers -----------------------------------------------------------------------------------------
def check_key(key: str) -> str:
    """The private key's path: it must exist, and have no spaces (it is passed inside SSH's ProxyCommand)."""
    if ' ' in key or not Path(key).expanduser().is_file():
        sys.exit('The SSH key must be an existing file with no spaces in its path, e.g. C:/Users/you/.ssh/kepler_demo')
    return str(Path(key).expanduser())


def jump_via(key: str, edge: str) -> list[str]:
    """Reach the backend through the edge (the jump host), with the same key for both hops."""
    return ['-o', f'ProxyCommand=ssh -i {key} -o IdentitiesOnly=yes -W %h:%p {SSH_USER}@{edge}']


def ssh_base(key: str) -> list[str]:
    return ['ssh', '-i', key, '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=accept-new',
            '-o', 'ServerAliveInterval=30', '-o', 'ConnectTimeout=15']


def on_edge(key: str, edge: str, command: str) -> None:
    if subprocess.run([*ssh_base(key), f'{SSH_USER}@{edge}', command], check=False).returncode:
        sys.exit(f'Failed on the edge server: {command.split()[0]} ...')


def on_backend(key: str, edge: str, backend: str, command: str) -> None:
    jump = jump_via(key, edge)
    if subprocess.run([*ssh_base(key), *jump, f'{SSH_USER}@{backend}', command], check=False).returncode:
        sys.exit(f'Failed on the backend server: {command.split()[0]} ...')


def copy_to(key: str, edge: str, src: Path, dest: str, backend: str | None = None) -> None:
    """Copy a folder's contents to a server (through the edge for the backend), as a tar stream over SSH."""
    tar = subprocess.Popen(['tar', '-C', str(src), '-cf', '-', '.'], stdout=subprocess.PIPE)
    target = [f'{SSH_USER}@{backend or edge}']
    jump = (jump_via(key, edge) if backend else [])
    ssh = subprocess.Popen([*ssh_base(key), *jump, *target,
                            f'sudo mkdir -p {dest} && sudo tar -C {dest} -xf - && sudo chown -R root:root {dest}'],
                           stdin=tar.stdout)
    assert tar.stdout is not None
    tar.stdout.close()   # only ssh holds the pipe now: if ssh fails early, tar stops instead of waiting forever
    ssh.wait()
    try:
        tar.wait(timeout=60)
    except subprocess.TimeoutExpired:
        tar.kill()
        sys.exit(f'Copying {src.name} failed: tar did not finish.')
    if ssh.returncode or tar.returncode:
        sys.exit(f'Copying {src.name} failed.')


def put_file(key: str, edge: str, text: str, dest: str) -> None:
    """Write a small secret file on the edge, readable by root only, sent over SSH's stdin (never a command line)."""
    done = subprocess.run([*ssh_base(key), f'{SSH_USER}@{edge}',
                           f'sudo install -m 600 -o root -g root /dev/stdin {dest}'],
                          input=(text + '\n').encode(), check=False)   # bytes: text mode adds \r on Windows
    if done.returncode:
        sys.exit(f'Could not write {dest} on the edge server.')


def wait_dns(host: str, ip: str, seconds: int = 300) -> None:
    import socket
    end = time.time() + seconds
    while time.time() < end:
        try:
            if socket.gethostbyname(host) == ip:
                return
        except OSError:
            pass
        time.sleep(10)
    sys.exit(f'{host} does not point at {ip} yet: check the DuckDNS page, then run deploy again.')


def deploy(host: str, edge: str, backend: str, key: str, email: str) -> None:
    host, edge, backend, key = check_host(host), check_ip(edge), check_ip(backend), check_key(key)
    if not re.fullmatch(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', email):
        sys.exit("Not an email address (Let's Encrypt sends certificate expiry notices there).")
    token_file = ROOT / '.secrets' / 'duckdns.token'
    if not token_file.exists():
        sys.exit(f'Save your DuckDNS token in {token_file.relative_to(ROOT)} first (one line; never in chat or git).')
    render(host, backend)
    print('0/4 edge: DuckDNS points the name at this server')
    put_file(key, edge, token_file.read_text(encoding='utf-8').strip(), '/etc/duckdns/token')
    put_file(key, edge, host.removesuffix('.duckdns.org'), '/etc/duckdns/domain')
    on_edge(key, edge, 'sudo /usr/local/sbin/duckdns-update')
    wait_dns(host, edge)
    print('1/4 backend: containers and migrations')
    copy_to(key, edge, BUILD / 'backend', f'{REMOTE}/backend', backend=backend)
    on_backend(key, edge, backend, f'cd {REMOTE}/backend && sudo chmod 600 .env && '
               'sudo docker compose -f compose.yml -f compose.server.yml up -d --wait && '
               'sudo bash apply_migrations.sh sudo docker compose -f compose.yml -f compose.server.yml')
    print('2/4 edge: the site')
    copy_to(key, edge, BUILD / 'site', '/var/www/kepler')
    copy_to(key, edge, BUILD / 'edge', f'{REMOTE}/edge')
    print("3/4 edge: the certificate (Let's Encrypt, HTTP challenge on port 80)")
    on_edge(key, edge, f'sudo test -e /etc/letsencrypt/live/{host}/fullchain.pem || '
            f'sudo certbot certonly --webroot -w /var/www/certbot -d {host} --non-interactive --agree-tos '
            f'-m {email} --no-eff-email')
    print('4/4 edge: nginx')
    on_edge(key, edge, f'sudo cp {REMOTE}/edge/kepler_proxy.conf /etc/nginx/kepler_proxy.conf && '
            f'sudo cp {REMOTE}/edge/kepler.conf /etc/nginx/sites-available/kepler.conf && '
            'sudo ln -sf /etc/nginx/sites-available/kepler.conf /etc/nginx/sites-enabled/kepler.conf && '
            'sudo rm -f /etc/nginx/sites-enabled/acme.conf && sudo nginx -t && sudo systemctl reload nginx')
    print(f'Deployed: https://{host}/  (check it with: pytest tests/test_cloud_demo.py, KEPLER_DEMO_HOST={host})')


# ---- operations: backup, restore, the restore drill, the audit trail, the demo-day check -----------------------
# A target is where the database runs: None for the rehearsal on this PC, or (key, edge, backend) on AWS.
Target = tuple[str, str, str] | None
REHEARSAL_DB = 'kepler-rehearsal-db-1'
NOT_DUMPED = [*NOT_BACKED_UP, 'auth.schema_migrations']   # Auth and the migrations rebuild these themselves
COPY_TABLE = re.compile(rb'^COPY ([a-z_]+\.[a-z_]+) ', re.MULTILINE)
DRILL_TABLES = ['auth.users', 'auth.identities', 'public.profiles', 'public.preferences', 'public.progress',
                'public.finds', 'public.predictions', 'public.rulings', 'public.audit_log', 'public.limits']
EVENTS = {   # Auth's audit actions, in plain words
    'user_confirmation_requested': 'sign-up: verification email sent',
    'user_signedup': 'email verified: account active',
    'user_repeated_signup': 'sign-up again with an existing email',
    'login': 'signed in',
    'logout': 'signed out',
    'token_refreshed': 'session refreshed',
    'token_revoked': 'session ended',
    'user_recovery_requested': 'password reset requested',
    'user_updated_password': 'password changed',
    'user_modified': 'account details changed',
    'user_deleted': 'account deleted (admin)',
}


def target_of(a: argparse.Namespace) -> Target:
    if a.rehearsal:
        return None
    if not (a.edge and a.key and a.backend):
        sys.exit('Give --rehearsal, or --edge, --backend and --key for the servers on AWS.')
    return check_key(a.key), check_ip(a.edge), check_ip(a.backend)


def in_db(target: Target, args: list[str]) -> list[str]:
    """A command inside the database container, as Postgres's superuser over the container's own socket."""
    if target is None:
        return ['docker', 'exec', '-i', REHEARSAL_DB, *args]
    key, edge, backend = target
    return [*ssh_base(key), *jump_via(key, edge), f'{SSH_USER}@{backend}',
            f'cd {REMOTE}/backend && sudo docker compose exec -T db {shlex.join(args)}']


def psql_args(*extra: str) -> list[str]:
    return ['psql', '-U', 'supabase_admin', '-d', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', *extra]


def sql(target: Target, query: str) -> list[list[str]]:
    out = subprocess.run(in_db(target, psql_args('-tA', '-F', '\t', '-c', query)), capture_output=True, check=False)
    if out.returncode:
        sys.exit(f'The database query failed: {out.stderr.decode(errors="replace").strip()[-300:]}')
    return [line.split('\t') for line in out.stdout.decode().splitlines() if line]


def dump(target: Target) -> bytes:
    """Every account and its progress (public and auth data); never sessions, tokens, Auth's logs or the catalog."""
    args = ['pg_dump', '-U', 'supabase_admin', '-d', 'postgres', '--data-only', '--schema=public', '--schema=auth',
            *[f'--exclude-table={t}' for t in NOT_DUMPED]]
    out = subprocess.run(in_db(target, args), capture_output=True, check=False)
    if out.returncode or b'COPY public.profiles ' not in out.stdout:
        sys.exit(f'The backup failed: {out.stderr.decode(errors="replace").strip()[-300:]}')
    return out.stdout


def backup(target: Target, label: str = '') -> Path:
    folder = ROOT / '.secrets' / 'db-backups'
    folder.mkdir(parents=True, exist_ok=True)
    where = 'rehearsal' if target is None else 'demo'
    out = folder / f'kepler-{where}-{dt.datetime.now():%Y%m%d-%H%M%S}{"-" + label if label else ""}.sql'
    out.write_bytes(dump(target))
    accounts = sql(target, 'select count(*) from auth.users')[0][0]
    print(f'Backup: {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB, {accounts} accounts)')
    return out


def load(target: Target, data: bytes) -> None:
    """Replace the backed-up tables' rows with the backup's, in one transaction (all or nothing).
    session_replication_role = replica switches the tables' checks off while loading, as a backup must."""
    tables = sorted({t.decode() for t in COPY_TABLE.findall(data)})
    script = (b'SET session_replication_role = replica;\n'
              + f'TRUNCATE {", ".join(tables)} CASCADE;\n'.encode() + data)
    out = subprocess.run(in_db(target, psql_args('--single-transaction', '-f', '-')), input=script,
                         capture_output=True, check=False)
    if out.returncode:
        sys.exit(f'Restore failed, nothing changed: {out.stderr.decode(errors="replace").strip()[-400:]}')


def restore(target: Target, path: Path, yes: bool) -> None:
    data = path.read_bytes() if path.is_file() else b''
    if b'COPY public.profiles ' not in data:
        sys.exit(f'{path} is not a backup made by demo_deploy.py.')
    if not yes:
        sys.exit('restore replaces every account and all progress with the backup. Run it again with --yes.')
    safety = backup(target, 'before-restore')
    load(target, data)
    print(f'Restored {path.name}. Everyone signs in again. The state before it: {safety.relative_to(ROOT)}')


def fingerprint(target: Target) -> dict[str, tuple[int, str]]:
    """Each table's row count and a hash of all its rows, to prove a restore brought back exactly what was there."""
    parts = [f"select '{t}', count(*), md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from {t} x"
             for t in DRILL_TABLES]
    return {t: (int(n), h) for t, n, h in sql(target, ' union all '.join(parts))}


def drill(target: Target, yes: bool) -> None:
    """The disaster-recovery drill: back up, lose everything, restore, and prove nothing changed."""
    if target is not None and not yes:
        sys.exit('The drill erases the live accounts and restores them from a fresh backup. On AWS, run it only '
                 'before real players arrive, with --yes.')
    before = fingerprint(target)
    if not before['auth.users'][0]:
        sys.exit('No accounts to protect yet: sign up once (or run the live tests) before the drill.')
    print(f"1/4 now: {before['auth.users'][0]} accounts, {before['public.finds'][0]} finds, "
          f"{before['public.predictions'][0]} predictions")
    path = backup(target, 'drill')
    data = path.read_bytes()
    tables = sorted({t.decode() for t in COPY_TABLE.findall(data)})
    print('2/4 the disaster: every account and all progress erased')
    sql(target, f'truncate {", ".join(tables)} cascade')
    lost = fingerprint(target)
    if lost['auth.users'][0] or lost['public.profiles'][0]:
        sys.exit('The erase did not take; drill stopped.')
    start = time.monotonic()
    print(f'3/4 recovery: restore {path.name}')
    load(target, data)
    took = time.monotonic() - start
    after = fingerprint(target)
    changed = [t for t in DRILL_TABLES if after[t] != before[t]]
    if changed:
        sys.exit(f'4/4 FAIL: these tables differ after the restore: {", ".join(changed)}')
    print(f'4/4 PASS: all {len(DRILL_TABLES)} tables identical to before (row counts and content hashes); '
          f'recovered in {took:.1f} s. Sessions were not restored: everyone signs in again.')


def audit(target: Target, hours: int) -> None:
    """Who did what, and when: Auth's own audit trail and the owner's actions. Never prints an email address."""
    rows = sql(target, "select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), "
                       "payload->>'action', left(md5(coalesce(payload->>'actor_id', '')), 8) "
                       'from auth.audit_log_entries '
                       f"where created_at > now() - make_interval(hours => {int(hours)}) "
                       'order by created_at desc limit 200')
    owner = sql(target, "select to_char(at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), action, "
                        "coalesce(target, '-'), result from public.audit_log "
                        f'where at > now() - make_interval(hours => {int(hours)}) order by at desc limit 50')
    print(f'Account events, last {hours} h (UTC; "account" is a short hash of the account id, never the email):')
    print(f'  {"time":19}  {"event":38}  account')
    for when, action, who in rows:
        print(f'  {when:19}  {EVENTS.get(action, action):38}  {who}')
    counts: dict[str, int] = {}
    for _, action, _ in rows:
        counts[action] = counts.get(action, 0) + 1
    print('  totals: ' + (', '.join(f'{EVENTS.get(a, a)} {n}' for a, n in sorted(counts.items())) or 'none'))
    print('Owner actions (roles, clean-ups):')
    for when, action, tgt, result in owner or [['-', 'none', '-', '-']]:
        print(f'  {when:19}  {action:24}  {tgt:20}  {result}')


class Pinned(http.client.HTTPSConnection):
    """HTTPS to an address of our choosing, while the certificate is checked against the real name."""
    def __init__(self, host: str, addr: str, context: ssl.SSLContext) -> None:
        super().__init__(host, 443, context=context, timeout=10)
        self.addr = addr

    def connect(self) -> None:
        sock = socket.create_connection((self.addr, 443), timeout=10)
        self.sock = self._context.wrap_socket(sock, server_hostname=self.host)  # type: ignore[attr-defined]


def preflight(host: str, edge: str, rehearsal: bool) -> None:
    """The demo-day check: infrastructure as coded, name, certificate, the door and the wall, in one go."""
    if rehearsal:
        host, edge = REHEARSAL_HOST, '127.0.0.1'
        ctx = ssl.create_default_context(cafile=str(BUILD / 'rehearsal' / 'tls' / 'fullchain.pem'))
    else:
        host, edge = check_host(host), check_ip(edge)
        ctx = ssl.create_default_context()
    results: list[tuple[bool, str, str]] = []

    def get(path: str) -> tuple[int, dict[str, str], dict]:
        conn = Pinned(host, edge, ctx)
        conn.request('GET', path, headers={'Host': host})
        res = conn.getresponse()
        res.read()
        cert = conn.sock.getpeercert() or {}  # type: ignore[union-attr]
        conn.close()
        return res.status, {k.lower(): v for k, v in res.getheaders()}, cert

    def check(name: str, fn) -> None:  # type: ignore[no-untyped-def]
        try:
            ok, detail = fn()
        except Exception as e:  # noqa: BLE001 - every failure is a result to report, not a crash
            ok, detail = False, f'{type(e).__name__}: {e}'
        results.append((ok, name, detail))

    def terraform() -> tuple[bool, str]:
        out = subprocess.run(['terraform', f'-chdir={DEPLOY / "terraform"}', 'plan', '-detailed-exitcode',
                              '-input=false', '-lock=false', '-no-color'], capture_output=True, text=True,
                             check=False)
        if out.returncode == 0:
            return True, 'AWS matches the code: no drift'
        if out.returncode == 2:
            return False, 'AWS differs from the code (a change by hand?): read `terraform plan`'
        return False, out.stderr.strip()[-200:]

    def dns() -> tuple[bool, str]:
        got = socket.gethostbyname(host)
        return got == edge, f'{host} -> {got}' + ('' if got == edge else f' (expected {edge})')

    def page() -> tuple[bool, str]:
        status, headers, cert = get('/')
        days = (ssl.cert_time_to_seconds(cert['notAfter']) - time.time()) / 86400
        hsts = 'strict-transport-security' in headers
        return (status == 200 and days > 7 and hsts,
                f'HTTP {status}, certificate valid {days:.0f} more days, HSTS {"on" if hsts else "MISSING"}')

    def door() -> tuple[bool, str]:
        status, _, _ = get('/auth/v1/user')
        return status in (401, 403), f'an account call without a token: HTTP {status} (the backend answered)'

    def wall() -> tuple[bool, str]:
        status, _, _ = get('/auth/v1/admin/users')
        return status == 404, f'Auth admin API through the edge: HTTP {status}'

    def redirect() -> tuple[bool, str]:
        conn = http.client.HTTPConnection(edge, 80, timeout=10)
        conn.request('GET', '/', headers={'Host': host})
        res = conn.getresponse()
        conn.close()
        where = res.getheader('location') or ''
        return res.status == 301 and where.startswith('https://'), f'HTTP {res.status} -> {where}'

    if not rehearsal:
        check('infrastructure (terraform plan)', terraform)
        check('name (DuckDNS)', dns)
    check('site over HTTPS', page)
    check('accounts reachable', door)
    check('admin API refused', wall)
    check('HTTP redirects to HTTPS', redirect)
    for ok, name, detail in results:
        print(f'  {"ok  " if ok else "FAIL"}  {name:34}  {detail}')
    if not all(ok for ok, _, _ in results):
        sys.exit('Preflight failed: see the lines marked FAIL (and "If something goes wrong" in DEPLOY_GUIDE.md).')
    print('Preflight passed.')


def tunnel(edge: str, backend: str, key: str) -> None:
    edge, backend, key = check_ip(edge), check_ip(backend), check_key(key)
    print('Opening the demo inbox at http://127.0.0.1:8025 (Ctrl+C closes the tunnel) ...')
    jump = jump_via(key, edge)
    subprocess.run([*ssh_base(key), *jump, '-N', '-L', '8025:127.0.0.1:8025', f'{SSH_USER}@{backend}'], check=False)


def main() -> None:
    p = argparse.ArgumentParser(description='The one-week cloud demo.')
    sub = p.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('secrets')
    s.add_argument('--rotate', action='store_true')
    r = sub.add_parser('rehearse')
    r.add_argument('action', choices=['up', 'test', 'down'])
    for name in ('render', 'deploy', 'tunnel'):
        q = sub.add_parser(name)
        if name in ('render', 'deploy'):
            q.add_argument('--host', required=True)
        if name != 'render':
            q.add_argument('--edge', required=True)
            q.add_argument('--key', required=True)
        q.add_argument('--backend', required=True)
        if name == 'deploy':
            q.add_argument('--email', required=True, help="for Let's Encrypt's expiry notices only")
    for name in ('backup', 'restore', 'drill', 'audit'):
        q = sub.add_parser(name)
        q.add_argument('--rehearsal', action='store_true', help='the rehearsal on this PC instead of AWS')
        q.add_argument('--edge')
        q.add_argument('--key')
        q.add_argument('--backend', default='10.20.2.10')
        if name == 'restore':
            q.add_argument('file', type=Path)
        if name in ('restore', 'drill'):
            q.add_argument('--yes', action='store_true')
        if name == 'audit':
            q.add_argument('--hours', type=int, default=24)
    f = sub.add_parser('preflight')
    f.add_argument('--rehearsal', action='store_true')
    f.add_argument('--host', default='')
    f.add_argument('--edge', default='')
    a = p.parse_args()
    if a.cmd == 'secrets':
        make_secrets(a.rotate)
    elif a.cmd == 'rehearse':
        rehearse(a.action)
    elif a.cmd == 'render':
        render(a.host, a.backend)
    elif a.cmd == 'deploy':
        deploy(a.host, a.edge, a.backend, a.key, a.email)
    elif a.cmd == 'tunnel':
        tunnel(a.edge, a.backend, a.key)
    elif a.cmd == 'backup':
        backup(target_of(a))
    elif a.cmd == 'restore':
        restore(target_of(a), a.file, a.yes)
    elif a.cmd == 'drill':
        drill(target_of(a), a.yes)
    elif a.cmd == 'audit':
        audit(target_of(a), a.hours)
    elif a.cmd == 'preflight':
        preflight(a.host, a.edge, a.rehearsal)


if __name__ == '__main__':
    main()
