"""CF-002: the security gate catches what it must (and passes on the local prototype when Supabase is running)."""

import base64
import json
import subprocess
import sys
from pathlib import Path

import pytest

from scripts.accounts import security_gate as gate

ROOT = Path(__file__).resolve().parents[1]


def _jwt(role: str) -> str:
    body = base64.urlsafe_b64encode(json.dumps({'role': role}).encode()).decode().rstrip('=')
    return f'eyJhbGciOiJIUzI1NiJ9.{body}.c2lnbmF0dXJl'


def test_secret_like_spots_every_kind_of_secret():
    assert gate.secret_like(f'const k = "{_jwt("service_role")}";')
    assert gate.secret_like('key: sb_secret_abc123')
    assert gate.secret_like('postgresql://postgres:hunter2@db.example.co:5432/postgres')
    assert not gate.secret_like(f'window.KEPLER_CLOUD = {{"anonKey": "{_jwt("anon")}"}};')   # the public key is fine
    assert not gate.secret_like('postgresql://db.example.co/postgres and plain words')


@pytest.mark.skipif(not (ROOT / 'web' / 'cloud.local.js').exists(), reason='needs the local cloud prototype running')
def test_the_gate_passes_on_the_local_prototype():
    out = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'accounts' / 'security_gate.py')],
                         capture_output=True, text=True, check=False, timeout=120)
    if 'Connection refused' in out.stderr or 'URLError' in out.stderr:
        pytest.skip('the local Supabase is not running')
    assert out.returncode == 0 and ' 0 failed' in out.stdout, out.stdout + out.stderr
    assert 'eyJ' not in out.stdout   # never prints a key


def test_rulings_come_from_the_maps_own_export(tmp_path, monkeypatch):
    """CF-005: only confirmed or false-positive rulings become rows; the score is never the page's to decide."""
    from scripts.accounts import manage
    (tmp_path / 'web' / 'data').mkdir(parents=True)
    (tmp_path / 'web' / 'data' / 'resolutions.js').write_text(
        'window.STARMAP_RESOLUTIONS = {"since":"2026-10-14","resolved":{"K00002.01":["false positive","2026-11-20"],'
        '"K00001.01":["confirmed","2026-11-21"],"K00003.01":["something else","2026-11-22"]}};\n', encoding='utf-8')
    monkeypatch.setattr(manage, 'ROOT', tmp_path)
    assert manage.rulings_from_export() == [{'koi': 'K00001.01', 'ruling': 'planet', 'ruled_on': '2026-11-21'},
                                            {'koi': 'K00002.01', 'ruling': 'not', 'ruled_on': '2026-11-20'}]


def test_cloud_backup_dumps_the_linked_project(tmp_path, monkeypatch):
    """A-04: `backup --linked` dumps the linked project's data (accounts and progress), never sessions or tokens."""
    from scripts.accounts import manage
    cmd = manage.backup_command(tmp_path / 'x.sql', linked=True)
    assert cmd[:4] == ['db', 'dump', '--linked', '--data-only'] and 'public,auth' in cmd
    assert 'auth.sessions' in cmd[cmd.index('--exclude') + 1] and 'auth.refresh_tokens' in cmd[cmd.index('--exclude') + 1]
    assert manage.backup_command(tmp_path / 'x.sql', linked=False)[2] == '--local'
    monkeypatch.setattr(manage, 'ROOT', tmp_path)
    assert manage.linked_ref() == ''                                        # not linked: backup --linked refuses
    (tmp_path / 'supabase' / '.temp').mkdir(parents=True)
    (tmp_path / 'supabase' / '.temp' / 'project-ref').write_text('abcdefghijklmnopqrst\n', encoding='utf-8')
    assert manage.linked_ref() == 'abcdefghijklmnopqrst'


def test_create_tester_works_with_the_terms_rule(tmp_path, monkeypatch):
    """A-22: the owner's create-tester sends the Terms version sign-up requires (against the local stack)."""
    import secrets as pysecrets

    from scripts.accounts import manage
    if not (ROOT / 'web' / 'cloud.local.js').exists():
        pytest.skip('needs the local cloud prototype running')
    try:
        manage.connection()
    except SystemExit:
        pytest.skip('the local Supabase is not running')
    name = f'TESTER-{pysecrets.token_hex(3).upper()}'
    monkeypatch.setattr(manage, 'SECRETS', tmp_path)                        # the password file goes to a temp folder
    try:
        manage.create_tester(name)
        assert (tmp_path / f'{name.lower()}.tester.txt').exists()
        role = manage.psql(f"select role from public.profiles where explorer_name = '{name}'").stdout.strip()
        assert role == 'tester'
    finally:
        manage.psql(f"delete from auth.users where email = '{name.lower()}@explorers.invalid'")
