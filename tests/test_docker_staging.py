"""CF-006a: the Docker staging stays local-only and serves the page with its security headers."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_compose_is_local_only_and_read_only():
    compose = (ROOT / 'docker' / 'staging' / 'compose.yml').read_text(encoding='utf-8')
    ports = [line.strip() for line in compose.splitlines() if line.strip().startswith('- "') and ':8080' in line]
    assert ports == ['- "127.0.0.1:8080:8080"']                       # never every network address
    assert '../../web:/usr/share/nginx/html:ro' in compose and 'read_only: true' in compose
    assert 'cap_drop: [ALL]' in compose and 'no-new-privileges:true' in compose
    assert 'nginx:1.27.5-alpine' in compose                           # an exact version


def test_nginx_sends_the_security_headers():
    conf = (ROOT / 'docker' / 'staging' / 'nginx.conf').read_text(encoding='utf-8')
    for header in ("frame-ancestors 'none'", 'X-Frame-Options "DENY"', 'nosniff', 'Referrer-Policy "no-referrer"',
                   'Permissions-Policy', 'server_tokens off'):
        assert header in conf, header
    assert r'location ~ /\.' in conf                                    # hidden files are never served
