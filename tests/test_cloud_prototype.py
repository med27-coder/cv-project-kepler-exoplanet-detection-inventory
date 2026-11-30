"""The cloud prototype end to end (branch cloud-prototype; web/src/49j-cloud.js), against the LOCAL backend only.

Skipped unless `npx supabase@2.122.1 start` is running and scripts/accounts/cloud_config.py has written
web/cloud.local.js. Sign up with an email and an explorer name, verify through the email Mailpit caught, merge this
browser's progress into the account, find it in a second browser, reset the password by email, sign out. Fake
addresses at example.com only; the accounts stay in the local database (`manage.py backup` before a reset).
"""

import json
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import pytest

from tests.test_browser import browser, open_page, site  # noqa: F401 (the fixtures)

ROOT = Path(__file__).resolve().parents[1]
API = 'http://127.0.0.1:54321'
MAILPIT = 'http://127.0.0.1:54324'


def _up(url: str) -> bool:
    try:
        urllib.request.urlopen(url, timeout=2)
        return True
    except urllib.error.HTTPError:
        return True   # it answered
    except OSError:
        return False


pytestmark = pytest.mark.skipif(not ((ROOT / 'web' / 'cloud.local.js').exists() and _up(f'{API}/auth/v1/health')
                                     and _up(f'{MAILPIT}/api/v1/info')),
                                reason='the local backend is not running (cloud prototype)')


def link_in_mail(to: str, kind: str) -> str:
    """The newest verify link of this kind (signup or recovery) that Mailpit caught for this address."""
    with urllib.request.urlopen(f'{MAILPIT}/api/v1/search?query=' + urllib.parse.quote(f'to:"{to}"'), timeout=5) as r:
        messages = json.loads(r.read())['messages']
    for m in messages:   # newest first
        with urllib.request.urlopen(f"{MAILPIT}/api/v1/message/{m['ID']}", timeout=5) as r:
            text = json.loads(r.read())['Text']
        found = re.search(r'http://127\.0\.0\.1:54321/auth/v1/verify\?[^\s<>"]+', text)
        if found and f'type={kind}' in found.group(0):
            return found.group(0)
    raise AssertionError(f'no {kind} email for {to}')


def test_sign_up_verify_merge_sync_reset(browser, site):  # noqa: F811 (the fixtures imported above)
    errors: list[str] = []
    tag = secrets.token_hex(3).upper()
    email, explorer, password = f'explorer.{tag.lower()}@example.com', f'TEST-{tag}', 'correct horse battery 1'
    page = open_page(browser, site + '?cloud', errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({ toured: true, toasts: false,"
                  " ach: { 'first-light': '2026-09-01' }, eggs: { pluto: '2026-09-02' } }))")
    page.reload()
    page.wait_for_selector('#cloud-btn:not([hidden])')                       # top right, only with ?cloud
    page.click('#cloud-btn')
    dialog = page.locator('#cloud-dialog')
    dialog.locator('[data-view="signup"]').click()
    dialog.locator('[name=email]').fill(email)
    dialog.locator('[name=explorer]').fill(explorer.lower())
    dialog.locator('[name=password]').fill(password)
    dialog.locator('[name=again]').fill(password)
    dialog.locator('[name=terms]').check()
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Almost there')")

    dialog.locator('[name=email]').fill(email)                                # not verified yet: refused
    dialog.locator('[name=password]').fill(password)
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('verify your email')")

    page.goto(link_in_mail(email, 'signup'))                                  # the email's link brings us back
    page.wait_for_selector('#cloud-merge')                                    # this browser's progress: merge it?
    assert '#' not in page.url and 'access_token' not in page.url             # the tokens are wiped from the address
    assert '1 achievements, 1 easter eggs' in dialog.inner_text()
    page.click('#cloud-merge')
    page.wait_for_function("() => document.querySelector('#cloud-synced')?.textContent.includes('last synced')")
    assert page.locator('#cloud-explorer').inner_text() == explorer
    stored = page.evaluate('JSON.stringify(Object.assign({}, localStorage))')
    assert email not in stored and password not in stored                    # no email or password in the browser
    page.click('#cloud-close')
    assert page.locator('#cloud-btn').inner_text() == explorer

    other = open_page(browser, site + '?cloud', errors)                       # another browser: the same progress
    other.wait_for_selector('#cloud-btn:not([hidden])')
    other.click('#cloud-btn')
    other.locator('#cloud-dialog [name=email]').fill(email)
    other.locator('#cloud-dialog [name=password]').fill(password)
    other.locator('#cloud-dialog [name=remember]').uncheck()                  # this one forgets when the tab closes
    other.locator('#cloud-dialog button[type=submit]').click()
    other.wait_for_selector('#cloud-explorer')
    saved = other.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert saved['ach'].get('first-light') == '2026-09-01' and saved['eggs'].get('pluto') == '2026-09-02'
    assert other.evaluate("localStorage.getItem('kepler.cloud.session')") is None
    assert other.evaluate("sessionStorage.getItem('kepler.cloud.session')")
    other.click('#cloud-signout')
    other.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Signed out')")
    assert other.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).ach['first-light']")   # kept

    other.locator('[data-view="forgot"]').click()                             # forgot password, by email
    other.locator('#cloud-dialog [name=email]').fill(email)
    other.locator('#cloud-dialog button[type=submit]').click()
    other.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('reset link')")
    other.goto(link_in_mail(email, 'recovery'))
    other.wait_for_selector('#cloud-dialog [name=again]')
    new_password = 'another long passphrase 2'
    other.locator('#cloud-dialog [name=password]').fill(new_password)
    other.locator('#cloud-dialog [name=again]').fill(new_password)
    other.locator('#cloud-dialog button[type=submit]').click()
    other.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('new password is saved')")
    refused = [e for e in errors if 'status of 400' in e]   # the browser logs the deliberate unverified sign-in
    assert len(refused) == 1 and not [e for e in errors if e not in refused], errors
