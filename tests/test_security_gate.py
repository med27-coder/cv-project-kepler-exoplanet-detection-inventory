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
