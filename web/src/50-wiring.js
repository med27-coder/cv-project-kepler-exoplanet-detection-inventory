// ---------------------------------------------------------------- wiring
const input = document.getElementById('query');
const suggest = document.getElementById('suggest');
document.getElementById('search').addEventListener('submit', e => {
  e.preventDefault();
  closeSuggestions();
  lookup(input.value);
  revealPick();
});

// NAV-002: on a narrow screen the system panel sits under the map, so whatever the player picks (a tap on the map,
// a search, a chip, the dice, a suggestion) is brought into view; MAP ↑ goes back. A link opened on load is left
// where it lands. The width is the one at which the panels stack (style.css, main).
const NARROW = window.matchMedia('(max-width: 760px)');
const sysPanel = document.getElementById('sys-title').closest('.panel');
const mapPanel = document.getElementById('map').closest('.panel');
function revealPick() {
  if (!NARROW.matches) return;
  const top = sysPanel.getBoundingClientRect().top;
  if (top >= 0 && top <= innerHeight * 0.4) return;   // already in view
  sysPanel.scrollIntoView({ block: 'start', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
}
document.getElementById('sys-map').addEventListener('click', () => {
  mapPanel.scrollIntoView({ block: 'start', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  document.getElementById('map').focus({ preventScroll: true });
});

// NAV-009: skip links to the map and the system view, the first stops for a keyboard.
document.querySelector('.skip-links').addEventListener('click', e => {
  const b = e.target.closest('[data-skip]');
  if (!b) return;
  const target = document.getElementById(b.dataset.skip);
  target.scrollIntoView({ block: 'center' });
  target.focus({ preventScroll: true });
});

// Type-ahead: system names and KOI numbers, spotlight and drawn systems first.
const searchIndex = STARS.map(s => ({
  s,
  keys: [s[COL.name].toLowerCase(), ...(s[COL.koi] != null ? [`koi-${s[COL.koi]}`] : [])],
  rank: s[COL.spot] ? 0 : s[COL.drawn] ? 1 : 2,
}));
let options = [], active = -1;

function closeSuggestions() {
  suggest.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  options = []; active = -1;
}

function showSuggestions() {
  let q = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/^koi\s*\d/.test(q)) q = q.replace(/^koi\s*-?\s*/, 'koi-');
  if (/^kepler\s*\d/.test(q)) q = q.replace(/^kepler\s*-?\s*/, 'kepler-');
  if (q.length < 2) {   // empty box: the systems you viewed last
    const recent = q ? [] : [...progress.systems].reverse().map(n => byName.get(n.toLowerCase())).filter(Boolean).slice(0, 5);
    if (!recent.length) { closeSuggestions(); return; }
    renderSuggestions(recent, 'recently viewed');
    return;
  }
  const starts = [], contains = [];
  for (const item of searchIndex) {
    if (item.keys.some(k => k.startsWith(q))) starts.push(item);
    else if (item.keys.some(k => k.includes(q))) contains.push(item);
  }
  const byRank = (a, b) => a.rank - b.rank ||
    a.s[COL.name].localeCompare(b.s[COL.name], 'en', { numeric: true });
  const eggs = EGGS.filter(e => progress.eggs[e.id] && (e.name.toLowerCase().includes(q) || e.query.toLowerCase().includes(q)))
    .slice(0, 3).map(egg => ({ egg }));   // easter eggs you've found are easy to revisit
  renderSuggestions([...eggs, ...[...starts.sort(byRank), ...contains.sort(byRank)].map(item => item.s)].slice(0, 8));
}

function renderSuggestions(list, note) {
  options = list;
  if (!options.length) { closeSuggestions(); return; }
  active = -1;
  suggest.innerHTML = options.map((s, i) => (s.egg ? `
    <li role="option" id="opt-${i}" data-i="${i}">${esc(s.egg.name)}<span>★ easter egg you found</span></li>` : `
    <li role="option" id="opt-${i}" data-i="${i}">${esc(s[COL.name])}
      <span>${note ? esc(note) : `${s[COL.koi] != null && !s[COL.name].startsWith('KOI') ? `KOI-${fmt(s[COL.koi])} · `.replace(/,/g, '') : ''}${
        s[COL.drawn] ? plural(s[COL.np], 'planet') : plural(s[COL.np], 'candidate')}`}</span></li>`)).join('');
  suggest.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function setActive(i) {
  active = (i + options.length) % options.length;
  if (!options[active].egg) prefetch(options[active]);
  suggest.querySelectorAll('li').forEach((li, k) => li.setAttribute('aria-selected', String(k === active)));
  input.setAttribute('aria-activedescendant', `opt-${active}`);
}

function choose(s) {
  if (s.egg) { input.value = s.egg.query; closeSuggestions(); lookup(s.egg.query); return; }
  input.value = s[COL.name];
  closeSuggestions();
  select(s);
  revealPick();
}

input.addEventListener('input', () => {   // emojis typed or pasted into the search box disappear at once
  const clean = noEmoji(input.value);
  if (clean !== input.value) {
    const at = noEmoji(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
    input.value = clean;
    input.setSelectionRange(at, at);
  }
  showSuggestions();
});
input.addEventListener('focus', showSuggestions);
input.addEventListener('keydown', e => {
  if (suggest.hidden) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
  else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(options[active]); }
  else if (e.key === 'Escape') closeSuggestions();
});
input.addEventListener('blur', () => setTimeout(closeSuggestions, 150));
suggest.addEventListener('mousedown', e => {   // mousedown fires before the input's blur
  const li = e.target.closest('li');
  if (li) { e.preventDefault(); choose(options[Number(li.dataset.i)]); }
});

// Surprise me: a random drawn system.
const drawnStars = STARS.filter(s => s[COL.drawn]);
document.getElementById('random').addEventListener('click', () => {
  achieve('dice');
  choose(drawnStars[Math.floor(Math.random() * drawnStars.length)]);
});

// Highlight toggles under the map.
const highlightBox = document.getElementById('highlights');
for (const [key, [name]] of Object.entries(HIGHLIGHTS)) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'chip'; b.dataset.key = key;
  b.setAttribute('aria-pressed', 'false');
  b.textContent = `${name} (${fmt(highlightSets[key].size)})`;
  b.addEventListener('click', () => {
    highlight = highlight === key ? null : key;
    if (highlight === 'hz') achieve('goldilocks');
    if (highlight) highlightTried(highlight);
    highlightBox.querySelectorAll('button').forEach(x =>
      x.setAttribute('aria-pressed', String(x.dataset.key === highlight)));
    renderBase();
  });
  highlightBox.appendChild(b);
}
const board = document.createElement('button');
board.type = 'button'; board.className = 'chip';
board.innerHTML = `${iconCanvas('trophy')} next planets`;   // pixel trophy (49c-ui.js)
board.addEventListener('click', showLeaderboard);
highlightBox.appendChild(board);

// The spotlight chips are written into index.html by build_web.py, so the page does not jump when this runs (NAV-014).
// If they ever differ from the data (a data refresh before a rebuild), they are made again here.
const chips = document.getElementById('chips');
if ([...chips.querySelectorAll('button[data-name]')].map(b => b.dataset.name).join('\n') !== SPOTLIGHT.join('\n')) {
  chips.replaceChildren(...SPOTLIGHT.map(name => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = name; b.dataset.name = name;
    return b;
  }));
}
chips.addEventListener('click', e => {
  const b = e.target.closest('button[data-name]');
  if (!b) return;
  input.value = b.dataset.name;
  lookup(b.dataset.name);
  revealPick();
});

document.getElementById('legend-sg').hidden = !DATA.scored;
document.getElementById('exported').textContent = `Exported ${DATA.exported}.`;

const START_INFO = info.innerHTML;   // the start screen, for Back to the first page of a visit
function showStart() {
  ++selectToken;
  title.textContent = 'PICK A STAR';
  info.innerHTML = START_INFO;
  setScene(null);
  selected = null;
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
}
function fromHash() {
  if (location.hash === handledHash) return;
  handledHash = location.hash;
  clearTimeout(hashTimer);   // a zoom still waiting to be written belongs to the page we left
  if (!location.hash) { closeWorldProfile(); showStart(); return; }
  let q;
  try {
    q = decodeURIComponent(location.hash.slice(1)).slice(0, MAX_QUERY);
  } catch {
    return;   // malformed %-escape in a hand-edited link: ignore it
  }
  const [name, query = ''] = q.split('?');
  const params = new URLSearchParams(query);
  pendingView = { view: params.get('view'), zoom: params.get('zoom'), edge: params.get('edge'), planet: params.get('planet') };
  if (query) achieve('link');
  closeWorldProfile();   // Back from an open profile: the page it belonged to
  if (name) { input.value = name; lookup(name, false); }
}
window.addEventListener('hashchange', fromHash);
window.addEventListener('popstate', fromHash);
renderBase();
fromHash();
