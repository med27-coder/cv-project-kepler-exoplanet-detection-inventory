"""CF-001b: the cloud config writer only ever gives the page a public key and one https project address."""

import base64
import json

from scripts.accounts import cloud_config as cc


def _jwt(claims: dict) -> str:
    body = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip('=')
    return f'eyJhbGciOiJIUzI1NiJ9.{body}.c2lnbmF0dXJl'


def test_only_the_public_key_is_accepted():
    assert cc.key_is_public(_jwt({'role': 'anon', 'ref': 'x'}))
    assert not cc.key_is_public(_jwt({'role': 'service_role', 'ref': 'x'}))
    assert cc.key_is_public('sb_publishable_abc')
    assert not cc.key_is_public('sb_secret_abc')
    assert not cc.key_is_public('not a key') and not cc.key_is_public('a.b.c')


def test_the_policy_gains_the_address_once():
    html = '<meta content="default-src \'none\'; connect-src http://127.0.0.1:54321; base-uri \'none\'">'
    url = 'https://abcdefghijklmnopqrst.supabase.co'
    once = cc.with_connect(html, url)
    assert f'connect-src http://127.0.0.1:54321 {url};' in once
    assert cc.with_connect(once, url) == once


def test_the_meta_tag_is_added_once():
    html = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">\n<title>x</title>'
    once = cc.with_meta(html)
    assert once.count(cc.META) == 1 and cc.with_meta(once) == once
    assert once.index('Content-Security-Policy') < once.index(cc.META)


def test_refs_and_page_check_match():
    assert cc.REF.match('abcdefghijklmnopqrst') and not cc.REF.match('evil.example.com/x')
    js = (cc.ROOT / 'web' / 'src' / '49j-cloud.js').read_text(encoding='utf-8')
    assert "https:\\/\\/[a-z0-9]{20}\\.supabase\\.co" in js            # the page accepts only that shape
    assert "production: /^https" in js and "local: /^http:" in js and "STAGING" in js
