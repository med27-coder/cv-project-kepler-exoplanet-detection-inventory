// ---------------------------------------------------------------- cloud accounts (prototype, branch cloud-prototype)
// docs/plans/ACCOUNTS_AND_ACCESS.md section 11, docs/plans/CLOUD_FOUNDATIONS.md. On for every visitor when the page
// carries <meta name="kepler-cloud"> (a cloud project: web/cloud.js, mode staging or production); otherwise only with
// ?cloud, for a local backend (web/cloud.local.js, mode local). Both files are written by
// scripts/accounts/cloud_config.py. Guest play is unchanged: the browser save stays the main copy.
// - SIGN IN at the top right opens one dialog: sign in, create an account (email, explorer name, password),
//   forgot password. The email is private: used to sign in, verify the account and reset the password, never shown
//   in the game or exported. Passwords and tokens are handled by Supabase Auth (bcrypt hashes; tokens never in our
//   tables). Verification and reset links come back here (#access_token=...), are read once and wiped from the URL.
// - The access token lives in memory; the refresh token in localStorage ("remember me") or sessionStorage.
// - After sign-in, progress in this browser and in the account are merged (earliest date of every find wins),
//   if the explorer agrees. Every sync (SYNC NOW, every two minutes while the tab is visible, a return visit) first
//   pulls the account and merges it in, then sends this browser's progress: two-way (A-01).
// - The player's rights (docs/legal/PRIVACY.md): DOWNLOAD MY DATA (everything the server holds, as JSON), DELETE MY
//   ACCOUNT (type the explorer name), SIGN OUT EVERYWHERE; the Terms and Privacy Notice version accepted is
//   recorded, and a new version is asked for before anything syncs again.
// Every message is set as text, never as HTML.

const CLOUD_PROJECT = Boolean(document.querySelector('meta[name="kepler-cloud"]'));   // A-03: a deployed site
const CLOUD_ON = CLOUD_PROJECT || new URLSearchParams(location.search).has('cloud');
const CLOUD_SESSION_KEY = 'kepler.cloud.session';
const CLOUD_DONE_KEY = 'kepler.cloud.merged';   // per account: the explorer already answered the merge question
const EXPLORER_NAME = /^[A-Z0-9][A-Z0-9-]{1,18}[A-Z0-9]$/;
const CLOUD_URL = {   // each mode accepts only its own kind of address
  local: /^http:\/\/(127\.0\.0\.1|localhost):\d+$/,
  staging: /^https:\/\/[a-z0-9]{20}\.supabase\.co$/,
  production: /^https:\/\/[a-z0-9]{20}\.supabase\.co$/,
  demo: /^https:\/\/[a-z0-9-]{1,63}\.duckdns\.org$/,   // the one-week class demo (deploy/aws, docs/cloud-demo)
};
const CLOUD_NOTES = {   // the line at the top of the dialog; none in production
  local: 'LOCAL TEST: this account lives on this computer only. Emails are caught by Mailpit.',
  staging: 'STAGING: a test copy. Accounts here may be erased at any time.',
  demo: 'CLASS DEMO: a one-week cloud demo. Emails go to a demo inbox, not to you, and every account is erased when it ends.',
};
const CLOUD_TERMS = '1.2';   // the Terms of Use and Privacy Notice version (public.current_terms() in the database)
const LEGAL_LINKS = `the <a href="legal/account-terms.html" target="_blank" rel="noopener">Terms of Use</a> and the
  <a href="legal/privacy.html" target="_blank" rel="noopener">Privacy Notice</a>`;
const cloud = { url: '', key: '', mode: '', access: '', refresh: '', expires: 0, user: null, explorer: '', lastSync: '', lastSent: '', remember: true, needsTerms: false };

function cloudStorage(remember = cloud.remember) {
  try { return remember ? localStorage : sessionStorage; } catch { return null; }
}
function cloudForget() {
  for (const s of [cloudStorage(true), cloudStorage(false)]) { try { s?.removeItem(CLOUD_SESSION_KEY); } catch { /* storage off */ } }
  try { localStorage.removeItem('kepler.cloud.base'); } catch { /* storage off */ }
  Object.assign(cloud, { access: '', refresh: '', expires: 0, user: null, explorer: '', lastSync: '' });
}
function cloudKeep(session) {
  cloud.access = session.access_token;
  cloud.refresh = session.refresh_token;
  cloud.expires = Date.now() + (Number(session.expires_in) || 3600) * 1000;
  cloud.user = session.user || cloud.user;
  try {
    cloudStorage(!cloud.remember)?.removeItem(CLOUD_SESSION_KEY);   // never a copy in both places
    cloudStorage()?.setItem(CLOUD_SESSION_KEY, JSON.stringify({ refresh: cloud.refresh }));
  } catch { /* storage off */ }
}

// One request to the backend. Messages come back as plain text for the dialog; nothing secret is ever logged.
async function cloudFetch(path, { method = 'POST', body, auth = false } = {}) {
  if (auth && cloud.refresh && Date.now() > cloud.expires - 60_000) await cloudRefresh();
  const res = await fetch(cloud.url + path, {
    method,
    headers: { apikey: cloud.key, 'Content-Type': 'application/json',
               Authorization: `Bearer ${auth && cloud.access ? cloud.access : cloud.key}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const msg = data && (data.msg || data.error_description || data.message || data.error);
    throw new Error(typeof msg === 'string' && msg.length < 200 ? msg : `The server said no (${res.status}).`);
  }
  return data;
}
async function cloudRefresh() {
  const s = await fetch(`${cloud.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST', headers: { apikey: cloud.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: cloud.refresh }),
  });
  if (!s.ok) { cloudForget(); throw new Error('Signed out: please sign in again.'); }
  cloudKeep(await s.json());
}
const cloudBack = () => `${location.origin}${location.pathname}?cloud`;   // where the email links bring people back

// ---- the dialog
const cloudDialog = document.getElementById('cloud-dialog');
const cloudButton = document.getElementById('cloud-btn');
let cloudView = 'signin';

function cloudRender(view = cloudView, note = '') {
  cloudView = view;
  const signedIn = Boolean(cloud.access);
  const tabs = signedIn || view === 'reset' ? '' : `
    <div class="cloud-tabs" role="tablist" aria-label="Account">
      <button type="button" role="tab" data-view="signin" aria-selected="${view === 'signin'}">SIGN IN</button>
      <button type="button" role="tab" data-view="signup" aria-selected="${view === 'signup'}">CREATE ACCOUNT</button>
    </div>`;
  const forms = {
    signin: `<form id="cloud-form" novalidate>
        <label>Email <input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <label>Password <input name="password" type="password" autocomplete="current-password" required minlength="12"></label>
        <label class="setting"><input name="remember" type="checkbox"${cloud.remember ? ' checked' : ''}> Remember me on this browser</label>
        <button type="submit">SIGN IN</button>
        <button type="button" class="ghost" data-view="forgot">FORGOT PASSWORD?</button>
      </form>`,
    signup: `<form id="cloud-form" novalidate>
        <label>Email <input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <span class="note">Private: only to sign in, verify your account and reset your password. Never shown in the game.</span>
        <label>Explorer name <input name="explorer" type="text" autocomplete="nickname" required maxlength="20" spellcheck="false"></label>
        <span class="note">What the game shows: 3 to 20 letters, digits or dashes, e.g. NOVA-9.</span>
        <label>Password <input name="password" type="password" autocomplete="new-password" required minlength="12"></label>
        <label>Password again <input name="again" type="password" autocomplete="new-password" required minlength="12"></label>
        <label class="setting"><input name="terms" type="checkbox" required> <span>I am 13 or older and accept ${LEGAL_LINKS}</span></label>
        <button type="submit">CREATE ACCOUNT</button>
      </form>`,
    forgot: `<form id="cloud-form" novalidate>
        <label>Email <input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <button type="submit">SEND A RESET LINK</button>
        <button type="button" class="ghost" data-view="signin">BACK TO SIGN IN</button>
      </form>`,
    reset: `<form id="cloud-form" novalidate>
        <p>Choose a new password.</p>
        <label>New password <input name="password" type="password" autocomplete="new-password" required minlength="12"></label>
        <label>Again <input name="again" type="password" autocomplete="new-password" required minlength="12"></label>
        <button type="submit">SAVE THE NEW PASSWORD</button>
      </form>`,
    account: `<div class="cloud-account">
        <p><span class="profile-label">EXPLORER</span> <b id="cloud-explorer"></b></p>
        <p><span class="profile-label">SIGNED IN AS</span> <span id="cloud-email"></span></p>
        <p><span class="profile-label">CLOUD SAVE</span> <span id="cloud-synced"></span></p>
        <button type="button" id="cloud-sync">SYNC NOW</button>
        <button type="button" class="ghost" id="cloud-signout">SIGN OUT</button>
        <p class="note">Signing out keeps your progress in this browser.</p>
        <details class="cloud-rights"><summary>YOUR DATA</summary>
          <button type="button" class="ghost" id="cloud-download">DOWNLOAD MY DATA</button>
          <button type="button" class="ghost" id="cloud-everywhere">SIGN OUT EVERYWHERE</button>
          <button type="button" class="ghost danger" data-view="delete">DELETE MY ACCOUNT</button>
          <p class="note">See ${LEGAL_LINKS}.</p>
        </details>
      </div>`,
    terms: `<div class="cloud-account">
        <p>The Terms of Use or the Privacy Notice changed. Please read and accept ${LEGAL_LINKS} to keep syncing.</p>
        <button type="button" id="cloud-accept">I ACCEPT</button>
        <button type="button" class="ghost" id="cloud-decline">NOT NOW (SIGN OUT)</button>
        <p class="note">Until then nothing syncs; your progress stays in this browser.</p>
      </div>`,
    delete: `<form id="cloud-form" novalidate>
        <p>Delete your account? Your email, explorer name and cloud progress are erased at once. This cannot be undone.
          This browser keeps its own copy of your progress.</p>
        <label>Type your explorer name to confirm <input name="confirm" type="text" autocomplete="off" required maxlength="20" spellcheck="false"></label>
        <button type="submit" class="danger">DELETE MY ACCOUNT</button>
        <button type="button" class="ghost" data-view="account">KEEP MY ACCOUNT</button>
      </form>`,
    merge: `<div class="cloud-merge">
        <p>This browser has progress of its own: <b id="cloud-local-count"></b>.</p>
        <p>Your account has: <b id="cloud-remote-count"></b>.</p>
        <button type="button" id="cloud-merge">MERGE THEM (KEEP EVERYTHING)</button>
        <button type="button" class="ghost" id="cloud-separate">KEEP SEPARATE</button>
        <button type="button" class="ghost" id="cloud-only">USE MY ACCOUNT'S</button>
        <p class="note">MERGE keeps every find from both, with its earliest date. KEEP SEPARATE signs out here: this
          browser stays a guest and nothing is sent. USE MY ACCOUNT'S downloads this browser's progress as a file
          first (load it back any time from the Galleria), then shows the account's.</p>
      </div>`,
  };
  cloudDialog.innerHTML = `
    <div class="dialog-head"><h2 id="cloud-title">${signedIn ? 'YOUR ACCOUNT' : 'EXPLORER ACCOUNT'}</h2>
      <button type="button" class="ghost" id="cloud-close" aria-label="Close">✕</button></div>
    ${CLOUD_NOTES[cloud.mode] ? '<p class="cloud-local note"></p>' : ''}
    ${tabs}${forms[signedIn && !['merge', 'reset', 'terms', 'delete'].includes(view) ? 'account' : view]}
    <p class="cloud-msg" role="status" aria-live="polite"></p>`;
  cloudDialog.querySelector('.cloud-msg').textContent = note;
  const banner = cloudDialog.querySelector('.cloud-local');
  if (banner) banner.textContent = CLOUD_NOTES[cloud.mode];
  cloudDialog.querySelector('#cloud-close').addEventListener('click', () => cloudDialog.close());
  cloudDialog.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => cloudRender(b.dataset.view)));
  if (signedIn && !['merge', 'reset', 'terms', 'delete'].includes(view)) {
    cloudDialog.querySelector('#cloud-explorer').textContent = cloud.explorer || '…';
    cloudDialog.querySelector('#cloud-email').textContent = cloud.user?.email || '';
    cloudDialog.querySelector('#cloud-synced').textContent = cloud.lastSync ? `last synced ${cloud.lastSync}` : 'not synced yet';
    cloudDialog.querySelector('#cloud-sync').addEventListener('click', () => cloudSync(true));
    cloudDialog.querySelector('#cloud-signout').addEventListener('click', () => cloudSignOut());
    cloudDialog.querySelector('#cloud-download').addEventListener('click', cloudDownload);
    cloudDialog.querySelector('#cloud-everywhere').addEventListener('click', () => cloudSignOut(true));
  }
  if (view === 'terms') {
    cloudDialog.querySelector('#cloud-accept').addEventListener('click', cloudAcceptTerms);
    cloudDialog.querySelector('#cloud-decline').addEventListener('click', () => cloudSignOut());
  }
  const form = cloudDialog.querySelector('#cloud-form');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); cloudSubmit(view, form); });
  (cloudDialog.querySelector('input') || cloudDialog.querySelector('button:not(#cloud-close)'))?.focus();
}
const cloudSay = text => { const m = cloudDialog.querySelector('.cloud-msg'); if (m) m.textContent = text; };

async function cloudSubmit(view, form) {
  const f = Object.fromEntries(new FormData(form));
  const email = String(f.email || '').trim();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    if (view === 'signin') {
      cloud.remember = f.remember === 'on';
      cloudKeep(await cloudFetch('/auth/v1/token?grant_type=password', { body: { email, password: f.password } }));
      await cloudAfterSignIn();
    } else if (view === 'signup') {
      const explorer = String(f.explorer || '').trim().toUpperCase();
      if (!EXPLORER_NAME.test(explorer)) throw new Error('Explorer names are 3 to 20 letters, digits or dashes.');
      if (String(f.password).length < 12) throw new Error('Passwords are 12 characters or more.');
      if (f.password !== f.again) throw new Error('The two passwords are different.');
      if (f.terms !== 'on') throw new Error('Please accept the Terms of Use and the Privacy Notice.');
      await cloudFetch(`/auth/v1/signup?redirect_to=${encodeURIComponent(cloudBack())}`,
        { body: { email, password: f.password, data: { explorer_name: explorer, terms_version: CLOUD_TERMS } } });
      cloudRender('signin', `Almost there: we sent a link to ${email}. Open it to verify your account, then sign in.`);
      return;
    } else if (view === 'forgot') {
      await cloudFetch(`/auth/v1/recover?redirect_to=${encodeURIComponent(cloudBack())}`, { body: { email } });
      cloudSay('If an account uses that email, a reset link is on its way.');   // the same answer either way
    } else if (view === 'reset') {
      if (String(f.password).length < 12) throw new Error('Passwords are 12 characters or more.');
      if (f.password !== f.again) throw new Error('The two passwords are different.');
      await cloudFetch('/auth/v1/user', { method: 'PUT', body: { password: f.password }, auth: true });
      await cloudAfterSignIn('Your new password is saved.');
    } else if (view === 'delete') {
      if (String(f.confirm || '').trim().toUpperCase() !== cloud.explorer) throw new Error('Type your explorer name to confirm.');
      await cloudFetch('/rest/v1/rpc/delete_my_account', { body: {}, auth: true });
      cloudForget();
      cloudButton.textContent = 'SIGN IN';
      cloudRender('signin', 'Your account is deleted. Your progress stays in this browser.');
    }
  } catch (err) {
    cloudSay(/email not confirmed|invalid login/i.test(err.message)
      ? 'That email and password do not match a verified account. New here? Open the link in the email we sent you first.'
      : err.message);
  } finally {
    button.disabled = false;
  }
}

// ---- after signing in: who am I, and the merge question
const countOf = p => `${Object.keys(p.ach || {}).length} achievements, ${Object.keys(p.eggs || {}).length} easter eggs`;
// finds this browser has that the account does not: only then is there anything to ask about
const hasProgress = (p, remote) => ['ach', 'eggs'].some(k => Object.keys(p[k] || {}).some(id => !(remote[k] || {})[id]));
async function cloudAfterSignIn(note = '', quiet = false) {   // quiet: a remembered session on a return visit
  const remote = await cloudFetch('/rest/v1/rpc/load_progress', { body: {}, auth: true }) || {};
  cloud.explorer = remote.explorer || '';
  cloudButton.textContent = cloud.explorer || 'ACCOUNT';
  cloud.needsTerms = remote.termsOk === false;
  if (cloud.needsTerms) { cloudRender('terms', note); if (quiet) cloudDialog.showModal(); return; }
  let asked = false;
  try { asked = (localStorage.getItem(CLOUD_DONE_KEY) || '').split(',').includes(cloud.user?.id || ''); } catch { /* storage off */ }
  if (hasProgress(progress, remote) && !asked) {
    cloudRender('merge');
    cloudDialog.querySelector('#cloud-local-count').textContent = countOf(progress);
    cloudDialog.querySelector('#cloud-remote-count').textContent = countOf(remote);
    cloudDialog.querySelector('#cloud-merge').addEventListener('click', () => cloudMerge(remote));
    cloudDialog.querySelector('#cloud-separate').addEventListener('click', cloudKeepSeparate);
    cloudDialog.querySelector('#cloud-only').addEventListener('click', () => cloudUseAccount(remote));
    if (quiet) cloudDialog.showModal();
    return;
  }
  cloudMergeRemote(remote);
  saveProgress();
  renderHeaderRank();
  cloudAnswered();   // merged: this browser and this account go together from now on
  cloudRender('account', note || `Welcome back, ${cloud.explorer}.`);
}
async function cloudMerge(remote) {
  mergeProgress(remote);   // the same rule as loading an Explorer Archive: earliest dates win, nothing is dropped
  saveProgress();
  renderHeaderRank();
  cloudAnswered();
  cloudRender('account');
  await cloudSync(true);
}

function cloudAnswered() {   // this account's merge question is answered in this browser
  try {
    const done = (localStorage.getItem(CLOUD_DONE_KEY) || '').split(',').filter(Boolean);
    if (cloud.user?.id && !done.includes(cloud.user.id)) localStorage.setItem(CLOUD_DONE_KEY, [...done, cloud.user.id].join(','));
  } catch { /* storage off */ }
}
function cloudKeepSeparate() {   // CF-004: nothing from this browser reaches the account; it plays on as a guest
  cloudForget();
  cloudButton.textContent = 'SIGN IN';
  cloudRender('signin', 'Kept separate: you are signed out here and this browser plays on as a guest. Your account is unchanged.');
}
function cloudUseAccount(remote) {   // CF-004: the account's progress only, after saving this browser's as a file
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ saveFormat: SAVE_FORMAT, gameVersion: VERSION, ...progress }, null, 2)],
    { type: 'application/json' }));
  a.download = `kepler-browser-progress-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  cloudAnswered();
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(remote)); } catch { cloudSay('This browser cannot save: nothing was changed.'); return; }
  location.reload();   // starts again from the account's progress (still signed in)
}

// ---- syncing: the browser copy goes to the account (the server keeps the earliest date of every find)
// Settings that a merge replaces with the incoming value: one changed here since the last sync keeps this
// browser's value, so pulling never undoes a change that has not been sent yet.
// "The base" is what those settings were when this browser and the account last agreed, kept per account in
// localStorage so it survives reloads; a setting that differs from it was changed here.
const CLOUD_SCALARS = ['favoriteWorld', 'motto', 'showcase', 'backdrop', 'toasts', 'sound', 'soundChoice', 'model', 'outfit', 'finalEmblem'];
const CLOUD_BASE_KEY = 'kepler.cloud.base';
const scalarsOf = p => Object.fromEntries(CLOUD_SCALARS.map(k => [k, p[k] === undefined ? null : p[k]]));
function cloudBase() {
  try {
    const b = JSON.parse(localStorage.getItem(CLOUD_BASE_KEY) || 'null');
    return b && b.user === cloud.user?.id ? b.values : null;
  } catch { return null; }
}
function cloudSetBase(values) {
  try { localStorage.setItem(CLOUD_BASE_KEY, JSON.stringify({ user: cloud.user?.id, values })); } catch { /* storage off */ }
}
function cloudMergeRemote(remote) {   // the account merged in; settings changed here since the base keep this browser's value
  const base = cloudBase(), now = scalarsOf(progress), mine = {};
  if (base) for (const k of CLOUD_SCALARS) if (JSON.stringify(now[k]) !== JSON.stringify(base[k])) mine[k] = progress[k];
  const before = JSON.stringify(progress);
  mergeProgress(remote);
  cloudSetBase(scalarsOf(progress));   // what the account holds
  Object.assign(progress, mine);
  if (JSON.stringify(progress) !== before) { saveProgress(); renderHeaderRank(); }
}
async function cloudPull() {   // the account's progress merged into this browser (A-01: two-way sync); false if the Terms changed
  const remote = await cloudFetch('/rest/v1/rpc/load_progress', { body: {}, auth: true }) || {};
  if (remote.termsOk === false) { cloud.needsTerms = true; return false; }
  cloudMergeRemote(remote);
  return true;
}
async function cloudSync(say = false, pull = true) {   // pull false: the tab is closing, just send
  if (!cloud.access || cloud.needsTerms) return;
  try {
    if (pull && !(await cloudPull())) { if (say && cloudDialog.open) cloudRender('terms'); return; }
    const payload = JSON.stringify(progress);
    if (!say && payload === cloud.lastSent) return;
    await cloudFetch('/rest/v1/rpc/save_progress', { body: { payload: progress }, auth: true });
    cloudSetBase(scalarsOf(progress));   // the account now holds these
    if (Object.keys(progress.calls).length) {   // CF-005: the server keeps its own dated record of each first call
      await cloudFetch('/rest/v1/rpc/record_predictions', { body: { calls: progress.calls }, auth: true });
    }
    cloud.lastSent = payload;
    cloud.lastSync = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (say && cloudDialog.open) cloudRender('account', 'Synced.');
  } catch (err) {
    if (say && cloudDialog.open) cloudSay(/too often/i.test(err.message) ? 'Synced a moment ago: try again in a minute.' : err.message);
  }
}
async function cloudSignOut(everywhere = false) {   // everywhere: every browser and device signed in to this account
  try { await cloudFetch(`/auth/v1/logout?scope=${everywhere ? 'global' : 'local'}`, { auth: true }); } catch { /* signed out here either way */ }
  cloudForget();
  cloudButton.textContent = 'SIGN IN';
  cloudRender('signin', `Signed out${everywhere ? ' everywhere' : ''}. Your progress stays in this browser.`);
}
async function cloudAcceptTerms() {
  try {
    await cloudFetch('/rest/v1/rpc/accept_terms', { body: { version: CLOUD_TERMS }, auth: true });
    cloud.needsTerms = false;
    await cloudAfterSignIn('Thank you. Syncing is back on.');
  } catch (err) { cloudSay(err.message); }
}
async function cloudDownload() {   // the right of access: everything the server holds about this account, as a file
  try {
    const data = await cloudFetch('/rest/v1/rpc/my_data', { body: {}, auth: true });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `kepler-account-data-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    cloudSay('Downloaded: everything your account holds.');
  } catch (err) { cloudSay(err.message); }
}

// ---- start: a deployed site (the meta tag) loads cloud.js; ?cloud tries the local backend first
async function cloudStart() {
  try { await loadScript(CLOUD_PROJECT ? 'cloud.js' : 'cloud.local.js'); } catch {
    if (CLOUD_PROJECT) return;
    try { await loadScript('cloud.js'); } catch { return; }
  }
  const cfg = window.KEPLER_CLOUD || {};
  const mode = cfg.mode || 'local';
  if (!CLOUD_URL[mode]?.test(cfg.url || '') || !cfg.anonKey) return;
  cloud.url = cfg.url; cloud.key = cfg.anonKey; cloud.mode = mode;
  cloudButton.hidden = false;
  cloudButton.addEventListener('click', () => { cloudRender(cloud.access ? 'account' : 'signin'); cloudDialog.showModal(); });
  // a verification or reset link: read its tokens once, then wipe them from the address bar
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('access_token')) {
    history.replaceState(null, '', `${location.pathname}?cloud`);
    cloudKeep({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token'), expires_in: hash.get('expires_in') });
    cloudDialog.showModal();
    try {
      cloud.user = await cloudFetch('/auth/v1/user', { method: 'GET', auth: true });
      if (hash.get('type') === 'recovery') cloudRender('reset');
      else await cloudAfterSignIn('Your email is verified. Welcome aboard.');
    } catch (err) { cloudRender('signin', err.message); }
  } else if (hash.get('error_description')) {
    history.replaceState(null, '', `${location.pathname}?cloud`);
    cloudRender('signin', 'That link has expired or was already used. Sign in, or ask for a new one.');
    cloudDialog.showModal();
  } else {
    let saved = null;
    for (const remember of [true, false]) {
      try { saved = saved || JSON.parse(cloudStorage(remember)?.getItem(CLOUD_SESSION_KEY) || 'null'); if (saved && !cloud.refresh) cloud.remember = remember; } catch { /* storage off */ }
    }
    if (saved?.refresh) {
      cloud.refresh = saved.refresh;
      try {
        await cloudRefresh();
        cloud.user = await cloudFetch('/auth/v1/user', { method: 'GET', auth: true });
        await cloudAfterSignIn('', true);   // A-01: a return visit gets the account's progress too
      } catch { cloudForget(); }
    }
  }
  setInterval(() => { if (document.visibilityState !== 'hidden') cloudSync(false); }, 120_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudSync(false, false); });
}
if (CLOUD_ON) queueMicrotask(cloudStart);
