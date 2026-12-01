"""CF-002: the security gate. It must pass before any cloud project takes real players (docs/plans/CLOUD_FOUNDATIONS.md).

    .venv\\Scripts\\python scripts\\accounts\\security_gate.py            # the local Supabase (web/cloud.local.js)
    .venv\\Scripts\\python scripts\\accounts\\security_gate.py --cloud    # the project in web/cloud.js

Checks, as an outsider holding only the page's public key:
  1. no player table gives up a single row (profiles, preferences, finds, progress, audit_log, predictions);
  2. no table can be written directly (writes go only through the database's own functions);
  3. sign-up needs a verified email (the auth server does not auto-confirm);
  4. no service key, secret key or database password sits anywhere in web/;
and, on the local database (as its owner): 5. every table in the public schema has row-level security on, and
6. the redirect addresses in supabase/config.toml are local only. On a cloud project, 5 and 6 are listed for the
person to confirm in the dashboard (the gate never holds a cloud service key). It never prints a key. Exit 1 on any
failure.
"""

import base64
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import manage  # the local database helpers

ROOT = Path(__file__).resolve().parents[2]
PLAYER_TABLES = ['profiles', 'preferences', 'finds', 'progress', 'audit_log', 'predictions']
ALL_TABLES = [*PLAYER_TABLES, 'limits', 'catalog', 'rulings']
TEXT = {'.js', '.html', '.css', '.json', '.md', '.txt', '.svg', '.map', '.webmanifest'}


def page_config(cloud: bool) -> dict:
    path = ROOT / 'web' / ('cloud.js' if cloud else 'cloud.local.js')
    if not path.exists():
        sys.exit(f'No {path.relative_to(ROOT)}: write it with scripts/accounts/cloud_config.py first.')
    m = re.search(r'window\.KEPLER_CLOUD = (\{.*\});', path.read_text(encoding='utf-8'))
    if not m:
        sys.exit(f'{path.relative_to(ROOT)} has no KEPLER_CLOUD.')
    return json.loads(m.group(1))


def request(url: str, key: str, method: str = 'GET', body: dict | None = None) -> tuple[int, str]:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:   # our own Supabase, from the page's config
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def secret_like(text: str) -> bool:
    """A service-role JWT, a new-style secret key, or a Postgres connection string with a password."""
    if 'sb_secret_' in text or re.search(r'postgres(ql)?://[^:\s/]+:[^@\s]+@', text):
        return True
    for token in re.findall(r'eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+', text):
        try:
            claims = json.loads(base64.urlsafe_b64decode(token + '=' * (-len(token) % 4)))
        except ValueError:
            continue
        if isinstance(claims, dict) and claims.get('role') not in (None, 'anon'):
            return True
    return False


def main() -> None:
    cloud = '--cloud' in sys.argv[1:]
    cfg = page_config(cloud)
    url, key = cfg['url'].rstrip('/'), cfg['anonKey']
    results: list[tuple[bool, str]] = []

    for table in PLAYER_TABLES:   # 1
        code, text = request(f'{url}/rest/v1/{table}?select=*&limit=1', key)
        rows = json.loads(text) if code == 200 and text.strip().startswith('[') else []
        results.append((not rows, f'the public key reads no rows of {table} (HTTP {code})'))
    for table in ALL_TABLES:   # 2
        code, _ = request(f'{url}/rest/v1/{table}', key, 'POST', {})
        results.append((code in (401, 403, 404), f'the public key cannot write to {table} directly (HTTP {code})'))
    code, text = request(f'{url}/auth/v1/settings', key)   # 3
    settings = json.loads(text) if code == 200 else {}
    results.append((code == 200 and settings.get('mailer_autoconfirm') is False,
                    'sign-up needs a verified email (no auto-confirm)'))
    leaks = [p.relative_to(ROOT).as_posix() for p in (ROOT / 'web').rglob('*')
             if p.is_file() and p.suffix in TEXT and secret_like(p.read_text(encoding='utf-8', errors='ignore'))]
    results.append((not leaks, 'no service key, secret key or database password in web/' + (f': {leaks}' if leaks else '')))

    if cloud:
        manual = ['every public table has row-level security on (Database > Tables: no "RLS disabled" badge)',
                  'Authentication > URL Configuration lists only the live page, no wildcard, no localhost']
    else:
        out = manage.psql("select string_agg(c.relname, ',') from pg_class c join pg_namespace n on n.oid = c.relnamespace "
                          "where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity")
        off = out.stdout.strip()
        results.append((out.returncode == 0 and not off, 'row-level security on every public table'
                        + (f' (off: {off})' if off else '') + ('' if out.returncode == 0 else ' (could not ask the database)')))
        toml = (ROOT / 'supabase' / 'config.toml').read_text(encoding='utf-8')
        m = re.search(r'^additional_redirect_urls = \[(.*?)\]', toml, re.MULTILINE)
        urls = re.findall(r'"([^"]+)"', m.group(1)) if m else []
        site = re.search(r'^site_url = "([^"]+)"', toml, re.MULTILINE)
        local = re.compile(r'^http://(127\.0\.0\.1|localhost)[:/]')
        results.append((bool(site) and all(local.match(u) for u in [*urls, site.group(1) if site else '']),
                        'redirect addresses are local only (supabase/config.toml)'))
        manual = []

    for ok, what in results:
        print(f'{"PASS" if ok else "FAIL"}  {what}')
    for what in manual:
        print(f'CHECK {what}')
    failed = sum(not ok for ok, _ in results)
    print(f'\n{len(results) - failed} passed, {failed} failed' + (f', {len(manual)} to check by hand' if manual else ''))
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
