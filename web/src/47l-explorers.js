// ---------------------------------------------------------------- every explorer beyond Earth orbit (HX-2)
// "explorers" / "deep space probes": every craft from every country that left Earth orbit, where it went, what it
// carried and where it landed (data/explorers.js, scripts/knowledge/export_explorers.py, from GCAT's records in
// knowledge/exploration/), with a filter by space programme and by world. Not an easter egg: a reference page. The
// craft the map draws from NASA JPL Horizons open there; a craft that is itself an easter egg keeps its name hidden
// ("???") until the explorer finds it, as the SPACECRAFT page does.
const EXPLORERS_QUERY = /^(the )?((all |every )?(explorers|space ?probes|deep space (probes|craft|missions)|planetary (probes|missions))( beyond earth( orbit)?)?)$/i;
// Where each world sits in the drawing (the filter's groups; the Sun's group holds L1, L2 and craft round the Sun).
const EXPLORER_WORLDS = {
  'High Earth orbit': ['EARTH', '#4a8fd6', 3], 'Moon': ['MOON', '#c8c8c8', 2], 'Sun': ['SUN', '#ffd34d', 5],
  'Mercury': ['MERCURY', '#a8a29a', 2], 'Venus': ['VENUS', '#e8c27a', 3], 'Mars': ['MARS', '#d0603a', 2],
  'Jupiter': ['JUPITER', '#d8a070', 5], 'Saturn': ['SATURN', '#e0c080', 4], 'Uranus': ['URANUS', '#8fd8e0', 3],
  'Neptune': ['NEPTUNE', '#4a70e0', 3], 'Small worlds': ['SMALL WORLDS', '#b09070', 1], 'Beyond': ['BEYOND', '#9a7ad6', 1],
};

// The drawing's order: out from the Sun, Earth and the Moon in their place, the small worlds where most of them are.
const EXPLORER_ORDER = ['Sun', 'Mercury', 'Venus', 'High Earth orbit', 'Moon', 'Mars', 'Small worlds', 'Jupiter',
  'Saturn', 'Uranus', 'Neptune', 'Beyond'];

let explorersLoad = null;
function loadExplorers() {
  if (!explorersLoad) {
    explorersLoad = loadScript('data/explorers.js').then(() => window.STARMAP_EXPLORERS);
    explorersLoad.catch(() => { explorersLoad = null; });
  }
  return explorersLoad;
}

// The easter eggs a craft's name would give away, still to be found: the explorer finds them by name first.
const explorerKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function explorerSecret(name) {
  const key = explorerKey(name);
  if (!key || progress.ach['grand-tour']) return null;
  return EGGS.find(e => ['craft', 'kepler', 'roadster'].includes(e.kind) && !progress.eggs[e.id] &&
    [e.name, e.query].some(w => { const t = explorerKey(w); return t === key || (t.length >= 5 && key.includes(t)); })) || null;
}
// A hidden egg's own words blanked from the rest of the row ("asteroid Psyche" gives Psyche away).
const explorerBlank = (text, egg) => !egg ? text : String(egg.name).split(/[\s-]+/)
  .filter(w => w.length >= 4 && !COMMON_WORDS.has(w.toLowerCase()))
  .reduce((t, w) => t.replace(new RegExp(`\\b${w.replace(/[^A-Za-z0-9]/g, '')}\\b`, 'gi'), '???'), text);

const explorerState = { programme: '', world: '', groups: {} };

// The easter egg a craft still is, if any: a map craft not found yet, or a name an egg would give away.
const explorerEgg = e => (e.h && !e.k && !craftFoundByName(e.h) ? EGG.get(craftEggId(e.h)) || { name: e.h } : null)
  || explorerSecret(e.n) || explorerSecret(e.o);

function explorerRow(e, names) {
  const egg = explorerEgg(e);
  const blank = text => esc(explorerBlank(text, egg));
  const who = blank(names[e.s] || e.s || 'unknown');
  const trail = (e.to || []).map(([to, when]) => `${blank(to)}${when ? ` <span class="dim">${esc(when)}</span>` : ''}`)
    .join(' → ');
  const landed = e.l ? `; landed on ${blank(e.l[0])}${e.l[1] ? ` (${blank(e.l[1])})` : ''}` : '';
  const carried = (e.c || []).map(([n, world]) => {
    const secret = explorerSecret(n);
    return `${secret ? '???' : blank(n)}${world ? ` (landed on ${blank(world)})` : ''}`;
  }).join(', ');
  const name = egg ? `??? <span class="dim">(an easter egg: search its name to find it)</span>`
    : `${esc(e.n)}${e.o ? ` <span class="dim">(${esc(e.o)})</span>` : ''}`;
  const open = e.h && !egg ? ` <button type="button" class="linkish" data-craft="${esc(e.k ? 'Spacecraft' : e.h)}" aria-label="${esc(e.n)} on the map">ON THE MAP</button>` : '';
  const record = e.r && !egg ? ` · <a href="${esc(e.r)}" target="_blank" rel="noopener noreferrer" aria-label="NASA record: ${esc(e.n)}">NASA record</a>` : '';
  const [vehicle, site, mass] = e.v || [];
  const launch = [vehicle && `on a ${blank(vehicle)}`, site && `from ${blank(site)}`, mass && blank(mass)].filter(Boolean);
  return `<li><b>${name}</b> · ${who} · launched ${esc(e.y || '?')}${launch.length ? ` ${launch.join(' ')}` : ''}${open}${record}
    ${trail ? `<br>${trail}` : ''}${landed}${carried ? `<br>Carried: ${carried}` : ''}</li>`;
}

function renderExplorers(data) {
  const names = Object.fromEntries(data.programmes.map(([s, n]) => [s, n]));
  const { programme, world } = explorerState;
  const inProgramme = data.explorers.filter(e => !programme || e.s === programme);
  explorerState.groups = Object.fromEntries(data.groups.map(g => [g, inProgramme.filter(e => e.g.includes(g)).length]));
  const shown = inProgramme.filter(e => !world || e.g.includes(world));
  const list = info.querySelector('.explorers-list'), count = info.querySelector('.explorers-count');
  if (count) count.textContent = `Showing ${fmt(shown.length)} of ${fmt(data.explorers.length)}.`;
  if (list) list.innerHTML = shown.map(e => explorerRow(e, names)).join('') || '<li>None: try another filter.</li>';
  list?.querySelectorAll('[data-craft]').forEach(b => b.addEventListener('click', () => lookup(b.dataset.craft)));
}

function showExplorers(updateHash = true, startWorld = '') {   // startWorld: open on one (a flight log's link, 30g)
  selected = null;
  const token = ++selectToken;
  title.textContent = 'EXPLORERS';
  info.innerHTML = '<p class="status">Loading…</p>';
  if (updateHash) history.replaceState(null, '', '#Explorers');
  Object.assign(explorerState, { programme: '', world: startWorld, groups: {} });
  loadExplorers().then(data => {
    if (token !== selectToken) return;
    const first = data.explorers[0];
    info.innerHTML = `
      <p class="big">★ BEYOND EARTH ORBIT ★</p>
      <p><b>${esc(fmt(data.explorers.length))}</b> craft from <b>${esc(fmt(data.programmes.length))}</b> space programmes
        have left Earth orbit since ${esc(first.n)} in ${esc((first.y || '').slice(0, 4))}, with
        <b>${esc(fmt(data.carried))}</b> more that rode on them (landers, rovers, probes and sample capsules). Each one's
        path: every world it flew past, orbited or landed on, in order, with the date it got there. Pick a space
        programme or a world to narrow the list.</p>
      <p class="explorers-filters">
        <label>Programme <select class="explorers-programme"><option value="">All programmes</option>
          ${data.programmes.map(([s, n, k]) => `<option value="${esc(s)}">${esc(n)} (${esc(fmt(k))})</option>`).join('')}</select></label>
        <label>World <select class="explorers-world"><option value="">Every world</option>
          ${data.groups.map(g => `<option value="${esc(g)}"${g === startWorld ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
      </p>
      <p class="explorers-count" role="status"></p>
      <ul class="facts explorers-list"></ul>
      <p class="note">Records: ${esc(data.credit)}, read ${esc(data.generated)}; an independent catalogue, not yet checked
        by a person. GCAT counts a craft's trip in phases: a flyby of Earth on the way out is listed, and the date is
        when it reached each world. Launch vehicle, site and mass: ${data.nasa ? `${esc(data.nasa.source)}, read
        ${esc(data.nasa.retrieved)}` : 'NASA NSSDCA'}, where its record's launch date agrees with GCAT's. ON THE MAP opens a craft the map draws where NASA JPL
        Horizons puts it today. Also try SPACECRAFT, TELESCOPES and ROADSTER.</p>`;
    const programme = info.querySelector('.explorers-programme'), world = info.querySelector('.explorers-world');
    programme.addEventListener('change', () => { explorerState.programme = programme.value; renderExplorers(data); });
    world.addEventListener('change', () => { explorerState.world = world.value; renderExplorers(data); });
    renderExplorers(data);
  }, () => { if (token === selectToken) info.innerHTML = '<p>The explorers could not be loaded; check your connection.</p>'; });
  setScene({ custom: seconds => drawExplorersScene(seconds) });
}

// Earth and the worlds in a row, with how many of the list went to each; a probe flies out to the chosen world.
function drawExplorersScene(seconds) {
  const h = SH - STRIP, keys = EXPLORER_ORDER, home = keys.indexOf('High Earth orbit');
  sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
  for (let k = 0; k < 50; k++) {
    sctx.fillStyle = k % 6 ? '#1e2550' : '#4a5590';
    sctx.fillRect(Math.floor(hash(`ex${k}`) * SW), Math.floor(hash(`ey${k}`) * h), 1, 1);
  }
  const step = (SW - 24) / (keys.length - 1), cy = Math.round(h / 2) + 4;
  const at = i => Math.round(12 + i * step);
  sctx.fillStyle = '#1e2550'; sctx.fillRect(at(0), cy, at(keys.length - 1) - at(0), 1);
  keys.forEach((g, i) => {
    const [label, colour, r] = EXPLORER_WORLDS[g], x = at(i), chosen = explorerState.world === g;
    if (r > 1) disc(sctx, x, cy, r, colour);
    else { sctx.fillStyle = colour; sctx.fillRect(x - 1, cy - 1, 2, 2); sctx.fillRect(x + 2, cy + 1, 1, 1); }
    const n = String(explorerState.groups[g] ?? '');
    pixelText(sctx, n, x - Math.round(textWidth(n) / 2), cy - 16 - (i % 2) * 8, chosen ? '#ffd34d' : '#e8ecff');
    if (chosen) pixelText(sctx, label, Math.max(2, Math.min(SW - textWidth(label) - 2, x - Math.round(textWidth(label) / 2))), cy + 10, '#ffd34d');
  });
  const target = keys.indexOf(explorerState.world);
  if (target >= 0 && target !== home) {   // a probe on its way from Earth to the chosen world, then again
    const f = REDUCED_MOTION ? 1 : Math.min(1, (seconds % 5) / 4);
    const px = Math.round(at(home) + (at(target) - at(home)) * f);
    sctx.fillStyle = '#fff3c4'; sctx.fillRect(px - 1, cy - 4, 3, 1); sctx.fillRect(px, cy - 5, 1, 3);
  }
  sctx.fillStyle = '#0b1024'; sctx.fillRect(0, SH - STRIP, SW, STRIP);
  const label = explorerState.world ? `TO ${EXPLORER_WORLDS[explorerState.world][0]}` : 'EVERY EXPLORER BEYOND EARTH ORBIT';
  pixelText(sctx, label, Math.round((SW - textWidth(label)) / 2), SH - STRIP + 8, '#ffd34d');
}
