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
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('verified account')")   # the same words as a wrong password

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


def sign_up_and_verify(chromium, url, errors, tag):
    email, explorer, password = f'rights.{tag.lower()}@example.com', f'RIGHTS-{tag}', 'a long enough passphrase 3'
    page = open_page(chromium, url + "?cloud", errors)
    page.wait_for_selector('#cloud-btn:not([hidden])')
    page.click('#cloud-btn')
    dialog = page.locator('#cloud-dialog')
    dialog.locator('[data-view="signup"]').click()
    assert dialog.locator('a[href="legal/privacy.html"]').count() == 1               # the Privacy Notice is linked
    assert dialog.locator('a[href="legal/account-terms.html"]').count() == 1         # and the Terms
    dialog.locator('[name=email]').fill(email)
    dialog.locator('[name=explorer]').fill(explorer)
    dialog.locator('[name=password]').fill(password)
    dialog.locator('[name=again]').fill(password)
    dialog.locator('button[type=submit]').click()                                     # the box is not ticked: refused
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Privacy Notice')")
    dialog.locator('[name=terms]').check()
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Almost there')")
    page.goto(link_in_mail(email, 'signup'))
    page.wait_for_selector('#cloud-explorer')
    return page, email, explorer, password


def test_download_sign_out_everywhere_and_delete(browser, site, tmp_path):  # noqa: F811 (the fixtures imported above)
    """The player's rights (docs/legal/PRIVACY.md): download everything, sign out everywhere, delete the account."""
    errors: list[str] = []
    page, email, explorer, password = sign_up_and_verify(browser, site, errors, secrets.token_hex(3).upper())
    dialog = page.locator('#cloud-dialog')
    dialog.locator('.cloud-rights summary').click()
    with page.expect_download() as dl:
        page.click('#cloud-download')
    assert dl.value.suggested_filename.startswith('kepler-account-data-')
    path = tmp_path / 'mine.json'
    dl.value.save_as(path)
    mine = json.loads(path.read_text(encoding='utf-8'))
    assert mine['account']['email'] == email and mine['profile']['explorer_name'] == explorer
    assert mine['profile']['terms_version'] == '1.2' and 'user_id' not in mine['profile']

    other = open_page(browser, site + '?cloud', errors)                             # a second device, signed in
    other.wait_for_selector('#cloud-btn:not([hidden])')
    other.click('#cloud-btn')
    other.locator('#cloud-dialog [name=email]').fill(email)
    other.locator('#cloud-dialog [name=password]').fill(password)
    other.locator('#cloud-dialog button[type=submit]').click()
    other.wait_for_selector('#cloud-explorer')
    other.locator('#cloud-dialog .cloud-rights summary').click()
    other.click('#cloud-everywhere')
    other.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Signed out everywhere')")
    page.reload()                                                                    # the first device lost its session
    page.wait_for_selector('#cloud-btn:not([hidden])')
    page.wait_for_function("() => document.getElementById('cloud-btn').textContent === 'SIGN IN'")

    page.click('#cloud-btn')                                                         # sign in again, then delete
    dialog.locator('[name=email]').fill(email)
    dialog.locator('[name=password]').fill(password)
    dialog.locator('button[type=submit]').click()
    page.wait_for_selector('#cloud-explorer')
    dialog.locator('.cloud-rights summary').click()
    dialog.locator('[data-view="delete"]').click()
    dialog.locator('[name=confirm]').fill('SOMEONE-ELSE')
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('Type your explorer name')")
    dialog.locator('[name=confirm]').fill(explorer.lower())
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('account is deleted')")
    dialog.locator('[name=email]').fill(email)                                       # gone: the sign-in is refused
    dialog.locator('[name=password]').fill(password)
    dialog.locator('button[type=submit]').click()
    page.wait_for_function("() => document.querySelector('.cloud-msg').textContent.includes('verified account')")
    refused = [e for e in errors if 'status of 400' in e or 'status of 401' in e or 'status of 403' in e]
    assert not [e for e in errors if e not in refused], errors


def _add_find(page, kind, item, day):   # play happened: the find is in this browser's save (then the page reloads)
    page.evaluate("""([kind, item, day]) => { const p = JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}');
        p[kind] = Object.assign(p[kind] || {}, { [item]: day }); localStorage.setItem('starmap.progress.v1', JSON.stringify(p)); }""",
                  [kind, item, day])
    page.reload()
    page.wait_for_function("() => document.getElementById('cloud-btn').textContent.startsWith('RIGHTS-')")


def _sync_now(page):
    page.wait_for_timeout(5500)   # the server refuses saves closer than limits.save_gap (5 s) apart
    page.click('#cloud-btn')
    page.click('#cloud-sync')
    page.wait_for_function("() => /Synced/.test(document.querySelector('.cloud-msg').textContent)")
    page.click('#cloud-close')


def test_two_devices_and_offline_play_keep_every_find(browser, site):  # noqa: F811 (the fixtures imported above)
    """CS-004: two devices saving different finds, and a device that played offline, all end with every find."""
    errors: list[str] = []
    one, email, _explorer, password = sign_up_and_verify(browser, site, errors, secrets.token_hex(3).upper())
    one.click('#cloud-close')
    two = open_page(browser, site + '?cloud', errors)
    two.wait_for_selector('#cloud-btn:not([hidden])')
    two.click('#cloud-btn')
    two.locator('#cloud-dialog [name=email]').fill(email)
    two.locator('#cloud-dialog [name=password]').fill(password)
    two.locator('#cloud-dialog button[type=submit]').click()
    two.wait_for_selector('#cloud-explorer')
    two.click('#cloud-close')

    _add_find(one, 'ach', 'first-light', '2026-11-01')                                # each device finds something
    _add_find(two, 'eggs', 'pluto', '2026-11-02')
    _sync_now(one)
    _sync_now(two)

    _add_find(one, 'ach', 'star-hopper', '2026-11-03')                               # device one plays, then loses the network
    one.context.set_offline(True)
    one.click('#cloud-btn')
    one.click('#cloud-sync')
    one.wait_for_function("() => document.querySelector('.cloud-msg').textContent.length > 0")
    assert 'Synced' not in one.locator('.cloud-msg').inner_text()                     # it says so, and keeps the find
    one.click('#cloud-close')
    one.context.set_offline(False)                                                   # back online: the next sync sends it
    _sync_now(one)

    three = open_page(browser, site + '?cloud', errors)                               # a third device sees all three
    three.wait_for_selector('#cloud-btn:not([hidden])')
    three.click('#cloud-btn')
    three.locator('#cloud-dialog [name=email]').fill(email)
    three.locator('#cloud-dialog [name=password]').fill(password)
    three.locator('#cloud-dialog button[type=submit]').click()
    three.wait_for_selector('#cloud-explorer')
    saved = three.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert saved['ach'].get('first-light') == '2026-11-01' and saved['ach'].get('star-hopper') == '2026-11-03'
    assert saved['eggs'].get('pluto') == '2026-11-02'
    assert not [e for e in errors if 'ERR_INTERNET_DISCONNECTED' not in e and 'Failed to fetch' not in e], errors


def test_landing_opens_the_real_account_dialog(browser, site):  # noqa: F811 (the fixtures imported above)
    """CF-003: with an account service, the landing's SIGN IN and CREATE ACCOUNT open the account dialog; GUEST plays."""
    errors: list[str] = []
    page = open_page(browser, site + '?landing&cloud', errors)
    page.wait_for_selector('#landing')
    page.wait_for_selector('#cloud-btn:not([hidden])')
    page.click('.landing-top [data-landing="signup"]')
    page.wait_for_selector('#cloud-dialog[open] [name=again]')                     # the sign-up form, for real
    assert page.locator('#landing').count() == 0
    assert page.locator('#cloud-dialog a[href="legal/privacy.html"]').count() == 1
    assert 'LOCAL TEST' in page.locator('#cloud-dialog .cloud-local').inner_text()   # A-03: the local mode says so
    assert not errors, errors


def _sign_in(page, email, password):
    page.click('#cloud-btn')
    page.locator('#cloud-dialog [name=email]').fill(email)
    page.locator('#cloud-dialog [name=password]').fill(password)
    page.locator('#cloud-dialog button[type=submit]').click()


def test_keep_separate_and_use_the_accounts(browser, site, tmp_path):  # noqa: F811 (the fixtures imported above)
    """CF-004: KEEP SEPARATE sends nothing and signs out; USE MY ACCOUNT'S saves this browser's progress as a file first."""
    errors: list[str] = []
    one, email, _explorer, password = sign_up_and_verify(browser, site, errors, secrets.token_hex(3).upper())
    one.click('#cloud-close')
    _add_find(one, 'ach', 'first-light', '2026-11-01')
    _sync_now(one)                                                                  # the account holds first-light

    two = open_page(browser, site + '?cloud', errors)                                # a browser with its own guest find
    two.wait_for_selector('#cloud-btn:not([hidden])')
    two.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({ toured: true, eggs: { pluto: '2026-11-05' } }))")
    two.reload()
    two.wait_for_selector('#cloud-btn:not([hidden])')
    _sign_in(two, email, password)
    two.wait_for_selector('#cloud-separate')
    two.click('#cloud-separate')
    two.wait_for_function("() => /Kept separate/.test(document.querySelector('.cloud-msg').textContent)")
    assert two.locator('#cloud-btn').inner_text() == 'SIGN IN'
    two.locator('#cloud-dialog [name=email]').fill(email)                          # the dialog is still open: sign in again
    two.locator('#cloud-dialog [name=password]').fill(password)
    two.locator('#cloud-dialog button[type=submit]').click()                        # the account never got pluto
    two.wait_for_selector('#cloud-only')
    with two.expect_download() as dl:
        two.click('#cloud-only')
    assert dl.value.suggested_filename.startswith('kepler-browser-progress-')
    path = tmp_path / 'browser.json'
    dl.value.save_as(path)
    assert json.loads(path.read_text(encoding='utf-8'))['eggs'] == {'pluto': '2026-11-05'}   # the guest find, kept
    two.wait_for_function("() => document.getElementById('cloud-btn').textContent.startsWith('RIGHTS-')")
    saved = two.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert saved['ach'].get('first-light') == '2026-11-01' and 'pluto' not in saved.get('eggs', {})
    assert not errors, errors


def test_a_synced_call_is_recorded_on_the_server(browser, site, tmp_path):  # noqa: F811 (the fixtures imported above)
    """CF-005: syncing sends the calls; the server keeps its own dated record, shown in DOWNLOAD MY DATA."""
    errors: list[str] = []
    page, _email, _explorer, _password = sign_up_and_verify(browser, site, errors, secrets.token_hex(3).upper())
    page.click('#cloud-close')
    page.evaluate("""() => { const p = JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}');
        p.calls = { 'K00752.01': ['planet', '2026-11-30', 'planet', 'Kepler-227', ''] };
        localStorage.setItem('starmap.progress.v1', JSON.stringify(p)); }""")
    page.reload()
    page.wait_for_function("() => document.getElementById('cloud-btn').textContent.startsWith('RIGHTS-')")
    _sync_now(page)
    page.click('#cloud-btn')
    page.locator('#cloud-dialog .cloud-rights summary').click()
    with page.expect_download() as dl:
        page.click('#cloud-download')
    path = tmp_path / 'mine.json'
    dl.value.save_as(path)
    calls = json.loads(path.read_text(encoding='utf-8'))['predictions']
    assert [(c['koi'], c['call']) for c in calls] == [('K00752.01', 'planet')]
    assert not errors, errors


def test_two_remembered_devices_stay_in_step(browser, site):  # noqa: F811 (the fixtures imported above)
    """A-01: two devices that both stay signed in receive each other's finds and settings without signing in again."""
    errors: list[str] = []
    one, email, _explorer, password = sign_up_and_verify(browser, site, errors, secrets.token_hex(3).upper())
    one.click('#cloud-close')
    two = open_page(browser, site + '?cloud', errors)
    two.wait_for_selector('#cloud-btn:not([hidden])')
    _sign_in(two, email, password)
    two.wait_for_selector('#cloud-explorer')
    two.click('#cloud-close')

    _add_find(two, 'eggs', 'pluto', '2026-11-02')                                  # device two finds something
    _sync_now(two)
    one.reload()                                                                    # device one comes back, still signed in
    one.wait_for_function("() => (JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}').eggs || {}).pluto === '2026-11-02'")

    one.evaluate("""() => { const p = JSON.parse(localStorage.getItem('starmap.progress.v1'));
        p.motto = 'HELLO FROM ONE'; localStorage.setItem('starmap.progress.v1', JSON.stringify(p)); }""")
    one.reload()
    one.wait_for_function("() => document.getElementById('cloud-btn').textContent.startsWith('RIGHTS-')")
    _sync_now(one)                                                                  # one sends its motto
    _sync_now(two)                                                                  # two pulls it, without signing in
    saved = two.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert saved.get('motto') == 'HELLO FROM ONE' and saved['eggs'].get('pluto') == '2026-11-02'
    assert not errors, errors
