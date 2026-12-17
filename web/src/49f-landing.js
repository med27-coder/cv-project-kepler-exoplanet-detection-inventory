// ---------------------------------------------------------------- landing page
// The first screen planned in docs/plans/ACCOUNTS_AND_ACCESS.md (section 9), second version
// (docs/plans/PLATFORM_HARDENING.md section 1): the journey in four steps, the visitor's own numbers, what an account
// will save and how it is protected. Guest first; SIGN IN / CREATE ACCOUNT at the top right say accounts are not open
// yet. The landing itself holds no form and sends nothing.
// LC-002 (docs/plans/LANDING_CAMPSITE.md): the first screen is the observer's camp (49l-campsite.js), with START
// EXPLORING as the one main action and SIGN IN / CREATE ACCOUNT small at the top right; the rest follows below.
// LC-005: it opens by itself on a first visit and after an hour away (the quick tour follows a new visitor's first one);
// ?landing opens it under tests.
// Every claim on it must stay literally true of what is built.

Object.assign(ICONS, {
  sync: put => {   // two arrows chasing round a circle
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - 5.5, y - 5.5), a = Math.atan2(y - 5.5, x - 5.5);
      if (Math.abs(d - 4.2) < 0.75 && Math.abs(Math.sin(a)) > 0.32) put(x, y, '#4fd17a');
    }
    for (const [x, y] of [[8, 4], [9, 3], [10, 4], [3, 7], [2, 8], [1, 7]]) put(x, y, '#4fd17a');
  },
  lock: put => {
    for (let y = 1; y < 6; y++) for (let x = 3; x < 9; x++) {
      if ((x === 3 || x === 8) && y > 1 || y === 1 && x > 3 && x < 8) put(x, y, '#9aa6d6');
    }
    for (let y = 5; y < 11; y++) for (let x = 2; x < 10; x++) put(x, y, y === 5 || y === 10 ? '#b8901a' : '#ffd34d');
    put(5, 7, '#070b1a'); put(6, 7, '#070b1a'); put(5, 8, '#070b1a'); put(6, 8, '#070b1a');
  },
  shield: put => {
    for (let y = 1; y < 11; y++) {
      const half = y < 6 ? 4 : Math.max(0, 9 - y);
      for (let x = 6 - half - 1; x <= 5 + half; x++) put(x, y, Math.abs(x - 5.5) > half - 0.5 || y === 1 ? '#9fd8ff' : '#2a6fb8');
    }
    for (const [x, y] of [[4, 5], [5, 6], [6, 5], [7, 4]]) put(x, y, '#e6ecff');   // a tick
  },
  key: put => {
    for (let y = 2; y < 7; y++) for (let x = 1; x < 6; x++) if (Math.hypot(x - 3, y - 4) < 2.6 && Math.hypot(x - 3, y - 4) > 1) put(x, y, '#ffd34d');
    for (let x = 5; x < 11; x++) put(x, 4, '#ffd34d');
    put(8, 5, '#ffd34d'); put(8, 6, '#ffd34d'); put(10, 5, '#ffd34d');
  },
  hourglass: put => {
    for (let y = 1; y < 11; y++) {
      const w = Math.abs(y - 5.5) - 0.5;
      for (let x = Math.round(5.5 - w); x <= Math.round(5.5 + w) - 1; x++) put(x, y, y === 1 || y === 10 ? '#9aa6d6' : y > 6 ? '#ffd34d' : '#e6ecff');
    }
  },
  export: put => {   // an arrow into a tray: download your progress
    for (let y = 1; y < 7; y++) { put(5, y, '#e6ecff'); put(6, y, '#e6ecff'); }
    for (const [x, y] of [[3, 5], [4, 6], [7, 6], [8, 5], [5, 7], [6, 7]]) put(x, y, '#e6ecff');
    for (let x = 1; x < 11; x++) put(x, 10, '#9aa6d6');
    put(1, 8, '#9aa6d6'); put(1, 9, '#9aa6d6'); put(10, 8, '#9aa6d6'); put(10, 9, '#9aa6d6');
  },
  planet: put => {   // a ringed world: explore
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - 5.5, y - 5.5);
      if (d < 3.6) put(x, y, x + y < 9 ? '#9fd8ff' : '#2a6fb8');
    }
    for (let x = 0; x < 12; x++) { const y = Math.round(6.5 - (x - 5.5) * 0.35); if (Math.abs(x - 5.5) > 2.5) put(x, y, '#ffd34d'); }
  },
  crystal: put => {   // a crystal ball on its stand: predictions
    for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - 5.5, y - 4.5);
      if (d < 4.2) put(x, y, d > 3.3 ? '#b56cff' : x < 5 && y < 4 ? '#e6ecff' : '#6b3fb8');
    }
    for (let x = 3; x < 9; x++) { put(x, 9, '#b8901a'); put(x, 10, '#ffd34d'); }
    put(7, 3, '#ffd34d');   // a star inside
  },
  book: put => {   // an open logbook: the Captain's Log
    for (let y = 2; y < 10; y++) for (let x = 1; x < 11; x++) put(x, y, x === 5 || x === 6 ? '#b8901a' : '#e6ecff');
    for (const y of [4, 6, 8]) { put(2, y, '#9aa6d6'); put(3, y, '#9aa6d6'); put(8, y, '#9aa6d6'); put(9, y, '#9aa6d6'); }
    for (let x = 1; x < 11; x++) put(x, 10, '#9aa6d6');
  },
  guide: put => {   // Star Gazer, the site's AI, as a small telescope on its tripod
    for (let i = 0; i < 9; i++) { put(3 + i, 8 - Math.floor(i * 0.6), '#e6ecff'); put(3 + i, 9 - Math.floor(i * 0.6), '#9aa6d6'); }
    put(12, 2, '#ffd34d'); put(12, 3, '#ffd34d'); put(13, 2, '#fff3b0');   // the lens catching starlight
    for (let y = 10; y < 15; y++) { put(7 - (y - 10), y, '#6f7d96'); put(7 + (y - 10), y, '#6f7d96'); put(7, y, '#6f7d96'); }
    put(2, 1, '#ffd34d'); put(14, 6, '#e6ecff');
  },
});

const LANDING_SAVED = ['Achievements, and the day you earned each', 'Easter eggs found', 'Systems saved and visited',
  'Stars you have looked at', 'Your planet-or-not calls', 'Trophies and your showcase', 'The daily mystery streak',
  'The astronaut\'s outfits', 'Sky events caught', 'Settings: sound, pop-ups, background, the score switch',
  'Your explorer name, and an emblem as your picture if you pick one',
  'Your email, only to sign in, verify the account and reset a forgotten password'];
const LANDING_NOT_SAVED = ['No real name', 'No location', 'No analytics or tracking', 'No ads', 'Nothing is ever sold',
  'Your email is never shown to other explorers'];
const LANDING_FEATURES = [   // the journey in four steps
  ['planet', 'EXPLORE WORLDS', 'Every star Kepler watched for planets, 3,600+ systems, each with its planets in pixel art.'],
  ['crystal', 'MAKE PREDICTIONS', 'Call a candidate PLANET or NOT A PLANET before NASA rules on it, and see who was right.'],
  ['trophy', 'EARN ACHIEVEMENTS', 'Achievements, ranks, trophies and hidden easter eggs to find across the map.'],
  ['book', 'YOUR CAPTAIN\'S LOG', 'Your journey kept day by day: every find, every call, every first.'],
];
const LANDING_CARDS = [   // every claim literally true today; cloud sync says COMING until it is online
  ['export', 'YOUR EXPLORER ARCHIVE', 'Download everything you have found as one file, any time, and load it in another browser.'],
  ['shield', 'NO ADS, NO TRACKING', 'Your progress stays in this browser. Nothing about you is collected or sold.'],
  ['sync', 'CLOUD SYNC · COMING', 'Join the Explorer Registry to carry your progress to any browser. Not open yet.'],
];
const LANDING_PROTECTION = [
  ['lock', 'ENCRYPTED IN TRANSIT', 'Every request travels over HTTPS.'],
  ['key', 'PASSWORDS NEVER SEEN', 'The sign-in service keeps only a scrambled form of your password. Nobody can read it.'],
  ['shield', 'ONLY YOU', 'Server rules let an account read and change its own progress and nothing else.'],
  ['hourglass', 'LIMITS', 'Repeated wrong passwords are slowed down, and saves and sign-ups are rate-limited.'],
];

const landingCards = list => list.map(([icon, head, text]) =>
  `<div class="landing-card">${iconCanvas(icon, 12)}<b>${esc(head)}</b><span>${esc(text)}</span></div>`).join('');

// "Your explorer so far", from this browser's own progress: a first visit shows the starting point.
function landingStats() {
  const calls = predictionStats(), systems = progress.systems.length;
  const stat = (value, label) => `<div class="landing-stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
  const fresh = !Object.keys(progress.ach).length && !systems;
  return `<div class="landing-you">
      <canvas width="16" height="16" data-stage="${rankIndex()}" aria-hidden="true"></canvas>
      <p><b>${esc(rankName())}</b><span>${fresh ? 'Every explorer starts as stardust. Open a star system to begin.'
        : 'Your rank so far, kept in this browser.'}</span></p>
    </div>
    <div class="landing-stats">
      ${stat(`${ACHIEVEMENTS.filter(a => progress.ach[a.id]).length} / ${ACHIEVEMENTS.length}`, 'ACHIEVEMENTS')}
      ${stat(`${EGGS.filter(e => progress.eggs[e.id]).length} / ${EGGS.length}`, 'EASTER EGGS')}
      ${stat(systems >= 200 ? '200+' : String(systems), 'SYSTEMS EXPLORED')}
      ${stat(`${calls.right} / ${calls.right + calls.wrong}`, `CALLS RIGHT${calls.waiting ? ` · ${calls.waiting} WAITING` : ''}`)}
    </div>`;
}

// The trophy shelf: the showcase trophies the explorer pinned (up to three), their badges and their latest
// achievements. Each opens its place in the Galleria; nothing here is a secret the explorer has not earned.
function landingShelf() {
  const showcase = progress.showcase.filter(id => progress.ach[id] && ACH.has(id)), badges = earnedBadges();
  const latest = ACHIEVEMENTS.filter(a => progress.ach[a.id] && a.id !== 'star-gazer')
    .sort((a, b) => String(progress.ach[b.id]).localeCompare(String(progress.ach[a.id]))).slice(0, 5);
  if (!latest.length) return '';
  const trophy = a => `<button type="button" class="landing-trophy" data-landing="trophy" data-id="${esc(a.id)}"
      title="${esc(a.title)}"><canvas width="16" height="16" data-trophy="${esc(a.id)}" aria-hidden="true"></canvas>
      <span>${esc(a.title)}</span></button>`;
  return `<h3 class="landing-h">MY SHOWCASE</h3>
    <div class="landing-shelf">${showcase.length ? showcase.map(id => trophy(ACH.get(id))).join('')
      : '<p class="landing-small">Pin up to three trophies: open one in the Galleria and choose SHOW ON MY PROFILE.</p>'}</div>
    ${badges.length ? `<h3 class="landing-h">BADGES</h3><div class="landing-shelf">${badges.map(g =>
      `<canvas width="16" height="16" data-badge="${esc(g)}" title="${esc(BADGES[g].name)}"></canvas>`).join('')}</div>` : ''}
    <h3 class="landing-h">LATEST ACHIEVEMENTS</h3>
    <div class="landing-shelf">${latest.map(trophy).join('')}</div>
    <button type="button" class="ghost landing-all" data-landing="achievements">ALL MY ACHIEVEMENTS</button>`;
}

// From the landing to the Galleria: its achievements, or one trophy's hologram.
function openFromLanding(id) {
  closeLanding();
  detailEgg = null;
  galleryDialog.showModal();
  showTab('ach');
  if (id) openHologram(id);
}

function landingMarkup() {
  return `<div class="landing-camp">
    <canvas class="landing-scene" width="${CAMP_W}" height="${CAMP_H}" aria-hidden="true"></canvas>
    <nav class="landing-top" aria-label="Account">
      <button type="button" class="ghost" data-landing="app" aria-expanded="false" aria-controls="landing-app-panel">GET THE APP</button>
      <button type="button" class="ghost" data-landing="signin" disabled title="Accounts open in a later version">SIGN IN</button>
      <button type="button" class="ghost" data-landing="signup" disabled title="Accounts open in a later version">CREATE ACCOUNT</button>
    </nav>
    <section class="landing-hero">
      <p class="landing-kicker">NASA KEPLER MISSION · 3,600+ STARS</p>
      <h1 id="landing-title">KEPLER STAR MAP</h1>
      <p class="landing-tagline">Explore 3,600+ worlds from NASA's Kepler mission.</p>
      <div class="landing-actions">
        <button type="button" data-landing="play">START EXPLORING</button>
      </div>
      <p class="landing-note">Playing as a guest: your progress is kept in this browser. Accounts open in a later version.</p>
      <div class="landing-app app-panel" id="landing-app-panel" hidden></div>
      <p class="landing-msg" role="status"></p>
    </section>
  </div>
  <div class="landing-inner">
    <aside class="landing-guide" aria-label="Star Gazer, your guide">
      ${iconCanvas('guide', 16)}
      <p><b>STAR GAZER</b><span>New here? I can show you around the map in three quick steps.</span></p>
      <button type="button" class="ghost" data-landing="tour">QUICK TOUR</button>
    </aside>
    <section>
      <h2>YOUR JOURNEY</h2>
      <div class="landing-cards landing-four">${landingCards(LANDING_FEATURES)}</div>
    </section>
    <section class="landing-so-far">
      <h2>YOUR EXPLORER SO FAR</h2>
      ${landingStats()}
      ${landingShelf()}
    </section>
    <section>
      <h2>WHY IT EXISTS</h2>
      <p>Every star NASA's Kepler telescope watched for planets, with its confirmed planets and its candidates, drawn
        as a map you can explore. Star Gazer, the AI behind the map, reads each signal and predicts which candidates
        are real planets. Explore, collect easter eggs, and see whether your calls beat the AI's.</p>
    </section>
    <section>
      <h2>YOUR DISCOVERIES BELONG TO YOU</h2>
      <div class="landing-cards">${landingCards(LANDING_CARDS)}</div>
    </section>
    <section class="landing-lists">
      <div><h2>WHAT AN ACCOUNT WILL SAVE</h2><ul class="landing-saved">${LANDING_SAVED.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
      <div><h2>WHAT IS NOT SAVED</h2><ul class="landing-not">${LANDING_NOT_SAVED.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        <p class="landing-small">The hosting provider keeps its own standard server logs, under its own privacy
          policy.</p></div>
    </section>
    <section>
      <h2>HOW ACCOUNTS ARE PROTECTED</h2>
      <div class="landing-cards">${landingCards(LANDING_PROTECTION)}</div>
    </section>
    <p class="landing-preview">COMING · the Explorer Registry is being built and tested, and opens in a later version.</p>
  </div>`;
}

function showLanding() {
  if (document.getElementById('landing')) return;
  const box = Object.assign(document.createElement('div'), { id: 'landing', className: 'landing' });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'landing-title');
  box.innerHTML = landingMarkup();
  document.body.appendChild(box);
  document.body.classList.add('landing-open');
  // A modal: the page underneath is out of reach (Tab, screen readers) until the camp closes.
  landingInert = [...document.body.children].filter(el => el !== box && !el.inert);
  landingInert.forEach(el => { el.inert = true; });
  drawCampsite(box.querySelector('.landing-scene'));   // the first frame at once; the loop animates it (LC-003)
  wake();
  paintIcons(box);
  paintRankArt(box);
  box.addEventListener('click', e => {
    const btn = e.target.closest('[data-landing]'), act = btn?.dataset.landing;
    if (act === 'trophy' || act === 'achievements') openFromLanding(act === 'trophy' ? btn.dataset.id : null);
    else if (act === 'play') startCampTilt(closeLanding);   // LC-004: the camera tilts up into the sky, then the map
    else if (act === 'tour') { closeLanding(); showTourStep(0); }
    else if (act === 'signin' || act === 'signup') landingAccount(box);
    else if (act === 'app') {   // 49o-app.js: IPHONE or ANDROID, and how to install it
      appPanelToggle(btn, box.querySelector('.landing-app'));
    }
  });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') closeLanding(); });
  box.querySelector('.landing-hero [data-landing="play"]').focus({ preventScroll: true });
}

// SIGN IN and CREATE ACCOUNT: accounts are not open yet, so a plain note (the cloud-prototype branch opens its
// account dialog here instead).
function landingAccount(box) {
  const msg = box.querySelector('.landing-hero .landing-msg');
  msg.textContent = 'Accounts are not open yet. Play as a guest: your progress is kept in this browser.';
}

function closeLanding() {
  campTilt = null;
  if (!landingOpen()) return;
  document.getElementById('landing').remove();
  document.body.classList.remove('landing-open');
  landingInert.forEach(el => { el.inert = false; });
  landingInert = [];
  document.getElementById('query')?.focus({ preventScroll: true });
  if (landingFirstVisit && !progress.toured && !tourBox) setTimeout(() => { if (!tourBox) showTourStep(0); }, 400);   // LC-005: then the tour
  landingFirstVisit = false;
}

const landingOpen = () => !!document.getElementById('landing');
let landingInert = [];   // what showLanding made inert, given back by closeLanding

// The camp opens on a first visit, whatever link brought the explorer here, and again once they have been away an hour
// (17 Dec 2026, the owner's choice; it opened on every visit from 14 Dec): a refresh or a quick return goes straight
// to the map. "Away" is an hour with no press, key or scroll, in any tab (the time is kept in localStorage); a tab
// left open that long shows the camp when the explorer comes back to it. It lies over the page, so a shared link
// (#system or another ?switch) is waiting underneath when they start exploring. Never under automated testing unless a
// test asks: ?landing always opens it, ?landingrule applies this rule. The quick tour still follows only a new
// visitor's first camp (LC-005: nothing found yet, tour not taken).
let landingFirstVisit = false;
function isFirstVisit() {
  return !progress.toured && !Object.keys(progress.ach).length && !progress.systems.length
    && !location.hash && !location.search && !navigator.webdriver;
}

const ACTIVE_KEY = 'starmap.lastActive', LANDING_AWAY = 60 * 60 * 1000;
function landingDue() {   // never here before, or away for an hour
  let last = 0;
  try { last = Number(localStorage.getItem(ACTIVE_KEY)) || 0; } catch { /* storage blocked: treat as new */ }
  return Date.now() - last > LANDING_AWAY;
}
let activeWritten = 0;
function markActive() {   // at most every 30 seconds
  if (Date.now() - activeWritten < 30_000) return;
  activeWritten = Date.now();
  try { localStorage.setItem(ACTIVE_KEY, String(activeWritten)); } catch { /* storage blocked */ }
}
const landingRule = !navigator.webdriver || /[?&]landingrule\b/.test(location.search);
function landingIfAway() {   // only presses and loads count as being here; this check never does
  if (landingRule && !landingOpen() && !document.hidden && landingDue()) showLanding();
}
queueMicrotask(() => {
  landingFirstVisit = isFirstVisit();
  if (/[?&]landing\b/.test(location.search)) { showLanding(); markActive(); }
  else landingIfAway();
  if (!landingRule) return;
  markActive();   // this visit counts
  for (const evt of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(evt, markActive, { capture: true, passive: true });
  document.addEventListener('visibilitychange', landingIfAway);   // back to a tab left open
  setInterval(landingIfAway, 60_000);   // an open, visible tab left alone for an hour
});

// Settings: OPEN THE WELCOME SCREEN brings the camp back at any time, with the explorer's trophies.
document.getElementById('set-welcome').addEventListener('click', () => { galleryDialog.close(); showLanding(); });
