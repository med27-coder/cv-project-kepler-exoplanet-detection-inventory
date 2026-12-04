"""The one-week cloud demo (deploy/aws/, docs/cloud-demo/, scripts/accounts/demo_deploy.py).

Two kinds of checks:
- **Static** (always, also in CI): the configuration cannot quietly drift into something unsafe: the edge's
  allowlist is exactly what the page calls, the backend publishes no port, the database API hides its schema, the
  Terraform keeps SSH off the open internet and the backend off the public subnet, and the generated keys are what
  they claim to be.
- **Live** (only with KEPLER_DEMO_HOST set): against the rehearsal (`demo_deploy.py rehearse up`, then
  `rehearse test`) or the real site on deploy day. HTTPS and its headers, everything outside the allowlist refused at
  the edge, the backend's ports closed from outside, and a whole account in a real browser: sign up, verify through
  the demo inbox, save, download, delete.

    KEPLER_DEMO_HOST     the DuckDNS name (kepler-rehearsal.duckdns.org for the rehearsal)
    KEPLER_DEMO_ADDR     connect here instead of looking the name up (127.0.0.1 for the rehearsal)
    KEPLER_DEMO_MAILPIT  the demo inbox (http://127.0.0.1:8025: the rehearsal, or the SSH tunnel on deploy day)
    KEPLER_DEMO_INSECURE_TLS  the rehearsal's self-signed certificate: pinned for Python, accepted by the browser
"""

import http.client
import json
import os
import re
import secrets
import socket
import ssl
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
DEPLOY = ROOT / 'deploy' / 'aws'
sys.path.insert(0, str(ROOT / 'scripts' / 'accounts'))
import demo_deploy
from cloud_config import key_is_public

HOST = os.environ.get('KEPLER_DEMO_HOST', '')
ADDR = os.environ.get('KEPLER_DEMO_ADDR', '')
MAILPIT = os.environ.get('KEPLER_DEMO_MAILPIT', '')
REHEARSAL_CA = ROOT / 'build' / 'demo' / 'rehearsal' / 'tls' / 'fullchain.pem'
live = pytest.mark.skipif(not HOST, reason='no live demo to check (set KEPLER_DEMO_HOST)')


# ---- static ---------------------------------------------------------------------------------------------------
def page_paths() -> set[str]:
    text = '\n'.join(p.read_text(encoding='utf-8') for p in (ROOT / 'web' / 'src').glob('*.js'))
    return set(re.findall(r'/(?:auth|rest)/v1/[a-z_/]+', text))


def edge_allowlist() -> set[str]:
    conf = (DEPLOY / 'edge' / 'nginx.conf.tmpl').read_text(encoding='utf-8')
    paths = set()
    for prefix, names in re.findall(r'location ~ \^(/(?:auth|rest)/v1/(?:rpc/)?)\(([a-z_|]+)\)\$', conf):
        paths |= {prefix + n for n in names.split('|')}
    return paths


def test_edge_allowlist_is_exactly_what_the_page_calls():
    # /auth/v1/verify is the email link itself (opened by the browser, never fetched by the page)
    assert edge_allowlist() == page_paths() | {'/auth/v1/verify'}


def test_edge_refuses_everything_else_and_sets_its_headers():
    conf = (DEPLOY / 'edge' / 'nginx.conf.tmpl').read_text(encoding='utf-8')
    assert 'location /auth/ { return 404; }' in conf and 'location /rest/ { return 404; }' in conf
    for header in ('Strict-Transport-Security', "frame-ancestors 'none'", 'X-Content-Type-Options', 'Referrer-Policy'):
        assert header in conf, header
    assert 'ssl_protocols TLSv1.2 TLSv1.3;' in conf
    proxy = (DEPLOY / 'edge' / 'kepler_proxy.conf').read_text(encoding='utf-8')
    assert 'proxy_set_header X-Real-IP $remote_addr;' in proxy   # overwritten, never the visitor's own header


def test_backend_publishes_nothing_but_the_gateway_on_its_private_address():
    base = (DEPLOY / 'backend' / 'compose.yml').read_text(encoding='utf-8')
    assert 'ports:' not in base
    assert 'PGRST_OPENAPI_MODE: disabled' in base
    assert 'PGRST_DB_SCHEMAS: public\n' in base
    assert 'GOTRUE_MAILER_AUTOCONFIRM: "false"' in base and 'GOTRUE_PASSWORD_MIN_LENGTH: "12"' in base
    server = (DEPLOY / 'backend' / 'compose.server.yml').read_text(encoding='utf-8')
    published = re.findall(r'- "([^"]+)"', server)
    assert published == ['${GATEWAY_BIND:?the backend\'s private IP}:8000:8000', '127.0.0.1:8025:8025']


def tf() -> str:
    return '\n'.join(p.read_text(encoding='utf-8') for p in (DEPLOY / 'terraform').glob('*.tf'))


def test_terraform_keeps_ssh_and_the_backend_off_the_internet():
    text = tf()
    for block in re.findall(r'resource "aws_vpc_security_group_ingress_rule" "[^"]+" \{.*?\n\}', text, re.DOTALL):
        if 'from_port = 22' in block.replace('  ', ' ') or re.search(r'from_port\s*=\s*22\b', block):
            assert '0.0.0.0/0' not in block, block                         # SSH only from the admin's address
    backend = re.search(r'resource "aws_instance" "backend" \{.*?\n\}', text, re.DOTALL)
    assert backend and re.search(r'associate_public_ip_address\s*=\s*false', backend.group(0))
    assert re.search(r'subnet_id\s*=\s*aws_subnet\.private\.id', backend.group(0))
    for inst in re.findall(r'resource "aws_instance" "[^"]+" \{.*?\n\}', text, re.DOTALL):
        assert re.search(r'http_tokens\s*=\s*"required"', inst)             # IMDSv2 only
        assert re.search(r'encrypted\s*=\s*true', inst)                     # encrypted disks
    assert 'aws_flow_log' in text and 'aws_network_acl' in text and 'aws_budgets_budget' in text


def test_generated_keys_are_what_they_claim():
    sec = 'a' * 64
    anon = demo_deploy.sign_jwt({'role': 'anon', 'iss': 'supabase'}, sec)
    service = demo_deploy.sign_jwt({'role': 'service_role', 'iss': 'supabase'}, sec)
    assert key_is_public(anon) and not key_is_public(service)


def test_the_demo_site_talks_only_to_its_own_host():
    html = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src http://127.0.0.1:54321;">'
    out = demo_deploy.site_csp(html, 'https://x.duckdns.org')
    assert 'connect-src https://x.duckdns.org;' in out and '127.0.0.1' not in out
    for bad in ('x.example.com', 'X.duckdns.org', 'a.b.duckdns.org', 'x.duckdns.org.evil.com'):
        assert not demo_deploy.HOST.match(bad), bad


# ---- live -----------------------------------------------------------------------------------------------------
class PinnedHTTPS(http.client.HTTPSConnection):
    """Connects to ADDR (if set) while speaking TLS to HOST, so the certificate is checked against the real name."""
    def connect(self) -> None:
        sock = socket.create_connection((ADDR or HOST, 443), timeout=10)
        self.sock = self._context.wrap_socket(sock, server_hostname=HOST)  # type: ignore[attr-defined]


def tls_context() -> ssl.SSLContext:
    if os.environ.get('KEPLER_DEMO_INSECURE_TLS'):
        return ssl.create_default_context(cafile=str(REHEARSAL_CA))   # the rehearsal's own certificate, pinned
    return ssl.create_default_context()


def request(path: str, method: str = 'GET', body: dict | None = None, headers: dict | None = None):
    conn = PinnedHTTPS(HOST, 443, context=tls_context(), timeout=10)
    conn.request(method, path, body=json.dumps(body) if body is not None else None,
                 headers={'Host': HOST, 'Content-Type': 'application/json', **(headers or {})})
    res = conn.getresponse()
    data = res.read()
    conn.close()
    return res, data


@live
def test_live_https_page_and_headers():
    res, data = request('/')
    assert res.status == 200 and b'KEPLER STAR MAP' in data.upper()
    for h in ('Strict-Transport-Security', 'X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy'):
        assert res.getheader(h), h
    assert 'nginx/' not in (res.getheader('Server') or '')                  # no version on show
    cfg, text = request('/cloud.js')
    key = re.search(rb'"anonKey": "([^"]+)"', text)
    assert cfg.status == 200 and key and key_is_public(key.group(1).decode())   # only the public key is published


@live
def test_live_http_redirects_to_https():
    conn = http.client.HTTPConnection(ADDR or HOST, 80, timeout=10)
    conn.request('GET', '/index.html', headers={'Host': HOST})
    res = conn.getresponse()
    assert res.status == 301 and res.getheader('Location') == f'https://{HOST}/index.html'


@live
@pytest.mark.parametrize('path', ['/auth/v1/admin/users', '/auth/v1/settings', '/auth/v1/health', '/rest/v1/',
                                  '/rest/v1/explorers', '/rest/v1/rpc/purge_unverified', '/.env', '/.git/config',
                                  '/cloud.local.js'])
def test_live_everything_outside_the_allowlist_is_refused(path):
    res, _ = request(path)
    assert res.status == 404, (path, res.status)


@live
def test_live_account_calls_need_a_signed_in_explorer():
    res, data = request('/rest/v1/rpc/my_data', 'POST', {})
    assert res.status in (401, 403), (res.status, data[:200])


@live
@pytest.mark.parametrize('port', [22, 3000, 5432, 8000, 9999])
def test_live_backend_ports_are_closed_from_outside(port):
    if ADDR in ('127.0.0.1', 'localhost') and port == 22:
        pytest.skip('the rehearsal has no SSH; on AWS port 22 is open to the admin address only')
    try:
        socket.create_connection((ADDR or HOST, port), timeout=3).close()
    except OSError:
        return
    pytest.fail(f'port {port} answered from outside')


def link_in_mail(to: str, kind: str) -> str:
    with urllib.request.urlopen(f'{MAILPIT}/api/v1/search?query=' + urllib.parse.quote(f'to:"{to}"'), timeout=5) as r:
        messages = json.loads(r.read())['messages']
    for m in messages:
        with urllib.request.urlopen(f"{MAILPIT}/api/v1/message/{m['ID']}", timeout=5) as r:
            text = json.loads(r.read())['Text']
        found = re.search(r'https://' + re.escape(HOST) + r'/auth/v1/verify\?[^\s<>"]+', text)
        if found and f'type={kind}' in found.group(0):
            return found.group(0)
    raise AssertionError(f'no {kind} email for {to}')


@pytest.fixture(scope='module')
def demo_browser():
    sync_api = pytest.importorskip('playwright.sync_api')
    args = [f'--host-resolver-rules=MAP {HOST} {ADDR}'] if ADDR else []
    with sync_api.sync_playwright() as p:
        try:
            b = p.chromium.launch(args=args)
        except Exception as e:   # noqa: BLE001 - Chromium not downloaded: skip, don't fail
            pytest.skip(f'Chromium not available: {e}')
        yield b
        b.close()


@live
@pytest.mark.skipif(not MAILPIT, reason='no demo inbox to read (set KEPLER_DEMO_MAILPIT)')
def test_live_a_whole_account_in_a_real_browser(demo_browser, tmp_path):
    errors: list[str] = []
    ctx = demo_browser.new_context(viewport={'width': 1280, 'height': 1000},
                                   ignore_https_errors=bool(os.environ.get('KEPLER_DEMO_INSECURE_TLS')))
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    tag = secrets.token_hex(3).upper()
    email, explorer, password = f'demo.{tag.lower()}@example.com', f'DEMO-{tag}', 'a long enough passphrase 4'
    page.goto(f'https://{HOST}/index.html')
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({ toured: true, toasts: false,"
                  " ach: { 'first-light': '2026-12-01' } }))")
    page.reload()
    page.wait_for_selector('#cloud-btn:not([hidden])')                      # accounts on, no ?cloud needed
    page.click('#cloud-btn')
    dialog = page.locator('#cloud-dialog')
    assert 'CLASS DEMO' in dialog.locator('.cloud-local').inner_text()       # it says what it is
    dialog.locator('[data-view="signup"]').click()
    dialog.locator('[name=email]').fill(email)
    dialog.locator('[name=explorer]').fill(explorer)
    dialog.locator('[name=password]').fill(password)
    dialog.locator('[name=again]').fill(password)
    dialog.locator('[name=terms]').check()
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Almost there')")
    page.goto(link_in_mail(email, 'signup'))                                  # the email's link, through the edge
    page.wait_for_selector('#cloud-merge')
    page.click('#cloud-merge')
    page.wait_for_function("() => document.querySelector('#cloud-synced')?.textContent.includes('last synced')")
    dialog.locator('.cloud-rights summary').click()
    with page.expect_download() as dl:
        page.click('#cloud-download')
    mine = json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))
    assert mine['account']['email'] == email and mine['profile']['explorer_name'] == explorer
    dialog.locator('[data-view="delete"]').click()                            # and leave nothing behind
    dialog.locator('[name=confirm]').fill(explorer)
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('account is deleted')")
    ctx.close()
    assert not errors, errors


def api_sign_in(email: str, password: str, anon: str) -> str:
    res, data = request('/auth/v1/token?grant_type=password', 'POST', {'email': email, 'password': password},
                        {'apikey': anon})
    assert res.status == 200, (res.status, data[:200])
    return json.loads(data)['access_token']


@live
@pytest.mark.skipif(ADDR not in ('127.0.0.1', 'localhost'), reason='the drill erases the database: rehearsal only')
def test_live_disaster_recovery_drill_brings_back_every_account():
    """Back up, erase everything, restore (demo_deploy.py drill), then the same explorer signs in again with the
    same password and finds the same progress: the backup really is a backup."""
    import subprocess
    anon = demo_deploy.load_secrets()['anon_key']
    tag = secrets.token_hex(3).lower()
    email, password = f'drill.{tag}@example.com', 'a long enough passphrase 5'
    res, data = request(f'/auth/v1/signup?redirect_to=https://{HOST}/', 'POST',
                        {'email': email, 'password': password,
                         'data': {'explorer_name': f'DRILL-{tag.upper()}', 'terms_version': '1.2'}}, {'apikey': anon})
    assert res.status == 200, (res.status, data[:200])
    link = link_in_mail(email, 'signup')
    res, _ = request(link.removeprefix(f'https://{HOST}'))                     # the email's link, through the edge
    assert res.status in (302, 303), res.status
    token = api_sign_in(email, password, anon)
    auth = {'apikey': anon, 'Authorization': f'Bearer {token}'}
    saved = {'ach': {'first-light': '2026-12-01'}, 'motto': 'Every star has a story.'}
    res, data = request('/rest/v1/rpc/save_progress', 'POST', {'payload': saved}, auth)
    assert res.status == 200, (res.status, data[:200])
    drill = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'accounts' / 'demo_deploy.py'), 'drill',
                            '--rehearsal'], capture_output=True, text=True, check=False)
    assert drill.returncode == 0 and '4/4 PASS' in drill.stdout, drill.stdout + drill.stderr
    auth['Authorization'] = f'Bearer {api_sign_in(email, password, anon)}'   # the restored password hash works
    res, data = request('/rest/v1/rpc/load_progress', 'POST', {}, auth)
    assert res.status == 200, (res.status, data[:200])
    back = json.loads(data)
    assert back['ach'] == saved['ach'] and back['motto'] == saved['motto'], back
    res, _ = request('/rest/v1/rpc/delete_my_account', 'POST', {}, auth)      # and leave nothing behind
    assert res.status in (200, 204)
