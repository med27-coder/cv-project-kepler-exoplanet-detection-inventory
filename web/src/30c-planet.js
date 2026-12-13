// The planet profile (docs/plans/OBSERVATORY_SOURCES.md, "Planet profiles"): click a planet on the drawing, or its
// name in the table, and a profile opens over the system. It shows a large pixel picture, what is measured (and what
// is not), what the numbers say about what it is made of, the discovery credit and the research dossier
// (30b-knowledge.js). BACK returns to the system; the arrows step through the planets of this system only.
// The picture is honest about what it is: Solar System planets are pixel art drawn from NASA's photographs; every
// other world is an impression made from its size and temperature (no telescope has photographed these), and a
// candidate is drawn as a ghost with a question mark until NASA confirms it.
const profileDialog = document.getElementById('planet-view');
let profileSystem = null;   // { name, detail } of the system on the drawing
let profileIndex = 0;
let profileOpener = null;   // the element to give focus back to
let profileToken = 0;       // a slow dossier load must not fill a planet the player has moved past

function worldProfileFor(name, detail) { profileSystem = { name, detail }; }

// What its numbers say it is made of. Only rules stated from measured values, each with its source; never a guess
// beyond them. Mass from size alone (mass_kind 'estimated') is not a measurement, so it never gives a density.
const COMPOSITION_REFS = {
  rogers: ['Rogers 2015, most 1.6 Earth-radius planets are not rocky', 'https://doi.org/10.1088/0004-637X/801/1/41'],
  fulton: ['Fulton et al. 2017, the radius gap', 'https://doi.org/10.3847/1538-3881/aa80eb'],
};
function worldComposition(p) {
  if (p.mass != null && p.radius != null && p.mass_kind === 'measured') {
    const rho = 5.51 * p.mass / p.radius ** 3;   // g/cm3, from Earth's mean density
    const what = rho >= 3.5 ? 'dense like rock and metal'
      : rho >= 1.5 ? 'between rock and gas: some water or a thick atmosphere is likely'
        : 'light: mostly gas, like the giant planets';
    return { text: `Density ${fmt(rho, 1)} g/cm³ (Earth 5.5, water 1.0), from its measured mass and size: ${what}.`,
             evidence: 'measured mass and radius', confidence: 'MEASURED', refs: [] };
  }
  if (p.radius == null) return { text: 'Unknown: neither its size nor its mass is measured.', evidence: 'none', confidence: 'UNKNOWN', refs: [] };
  const r = p.radius;
  const what = r < 1.6 ? 'most planets this small whose mass is measured are rocky'
    : r < 4 ? 'most planets of this size whose mass is measured have a thick envelope of gas or a lot of water (sub-Neptunes)'
      : r < 10 ? 'planets of this size are Neptune-like: mostly gas and ice'
        : 'a planet this large is a gas giant, mostly hydrogen and helium';
  return { text: `No measured mass, so by size alone (${fmt(r, 2)} x Earth's): ${what}.`,
           evidence: 'radius only', confidence: 'SIZE ONLY', refs: r < 4 ? ['rogers', 'fulton'] : [] };
}

// The picture: a lit sphere on a 120-pixel canvas, drawn with the map's own planet looks (20-system.js).
function drawProfilePlanet(canvas, p) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k++) {   // a few fixed background stars
    ctx.fillStyle = hash(`${p.name}s${k}`) < 0.2 ? '#9aa6d6' : '#3a4366';
    ctx.fillRect(Math.floor(hash(`${p.name}x${k}`) * W), Math.floor(hash(`${p.name}y${k}`) * H), 1, 1);
  }
  const r = 40, cx = W / 2, cy = H / 2, lx = -0.8, ly = -0.6;
  if (p.art && SOLAR_ART[p.art]) {
    solarPlanet(ctx, cx, cy, { ...p, size: p.art === 'saturn' ? 26 : r, noMoon: true }, lx, ly, 0);
    return;
  }
  const known = p.radius != null || p.teq != null;
  const color = known ? planetColor(p.teq) : '#8a8f9e';
  bigPlanet(ctx, cx, cy, r, color, known ? planetLook(p) : 'plain', String(p.koi || p.name), lx, ly);
  const ghost = p.status === 'candidate';
  if (ghost) {   // a candidate: every other pixel left dark, like the hollow rings on the map
    ctx.fillStyle = '#070b1a';
    for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1 + (y % 2); x <= cx + r + 1; x += 2) ctx.fillRect(x, y, 1, 1);
  }
  if (ghost || !known) {   // the map's question mark, four times larger
    ctx.fillStyle = ghost ? '#ffd34d' : '#e6ecff';
    QUESTION.forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === '1') ctx.fillRect(cx - 10 + x * 4, cy - 14 + y * 4, 4, 4);
    }));
  }
}

// The same four looks as the map (planetLook), drawn large: a soft terminator, and a texture the same every time
// for the same planet (seeded by its id). Bands for a giant, a dark crust with lava for a very hot world, polar caps
// for a cold small one, a mottled surface otherwise.
function bigPlanet(ctx, cx, cy, r, color, look, seed, lx, ly) {
  const cell = (dx, dy, k) => hash(`${seed}${k}${Math.floor((dx + r) / k)},${Math.floor((dy + r) / k)}`);
  const tilt = (hash(seed + 't') - 0.5) * 0.4, storm = hash(seed + 'o') < 0.5;
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
    for (let dx = -w; dx <= w; dx++) {
      const lit = (dx * lx + dy * ly) / (r + 0.5);
      const f = lit > 0.45 ? 1.15 : lit > 0.1 ? 1 : lit > -0.2 ? 0.84 : lit > -0.45 ? 0.6 : 0.38;
      let c = color, g = 1;
      if (look === 'giant') {
        const band = Math.floor(((dy + dx * tilt + 3 * Math.sin(dx / 6 + hash(seed) * 6)) + r) * 6 / r);
        g = band % 2 ? 0.78 : 1.08;
        const sx = dx - r * 0.3, sy = dy - r * 0.25;
        if (storm && sx * sx / 4 + sy * sy < r * r / 60) { c = shade(color, 1.35); g = 1; }   // a storm
      } else if (look === 'molten') {
        c = cell(dx, dy, 6) < 0.5 ? '#5a2a1e' : '#4a2018';   // a dark crust
        const n = cell(dx, dy, 3);
        if (n < 0.14) { c = n < 0.04 ? '#ffe08a' : '#ff8a3c'; g = Math.max(1, 0.95 / f); }   // lava glows on the night side too
      } else {
        const n = cell(dx, dy, 5);
        g = n < 0.3 ? 0.86 : n > 0.85 ? 1.1 : 1;
        if (look === 'icy' && Math.abs(dy) > r * 0.74) { c = '#eef6ff'; g = 1; }
      }
      ctx.fillStyle = shade(c, f * g);
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
}

function pictureNote(p) {
  if (p.art && SOLAR_ART[p.art]) return 'PIXEL ART drawn from NASA\'s photographs of it.';
  if (p.status === 'candidate') return 'A PLACEHOLDER: a candidate, not yet confirmed as a planet. Drawn from its size and temperature, with a question mark until NASA rules.';
  if (p.radius == null && p.teq == null) return 'A PLACEHOLDER: its size and temperature are not measured, so there is nothing to draw it from.';
  return 'AN IMPRESSION, not a photograph: no telescope has seen this world itself. Colour from its temperature, '
    + 'bands for a giant, lava for a very hot world, ice caps for a cold small one.';
}

// Naming credit (OS-2, docs/plans/OBSERVATORY_SOURCES.md): every name a world goes by and who gave it. A Kepler
// world's names are catalogue designations, each given by a team; none is on the IAU's NameExoWorlds 2019 list
// (checked 12 Dec 2026), so no proper name is shown.
const NAME_SOURCES = {
  koi: ["NASA Exoplanet Archive: the KOI table", 'https://exoplanetarchive.ipac.caltech.edu/docs/PurposeOfKOITable.html'],
  kic: ['Brown et al. 2011, the Kepler Input Catalog', 'https://doi.org/10.1088/0004-6256/142/4/112'],
  archive: ['NASA Exoplanet Archive', 'https://exoplanetarchive.ipac.caltech.edu/'],
};
function worldNames(p, detail) {
  if (detail.home) return '';
  const src = k => `<a href="${esc(NAME_SOURCES[k][1])}" target="_blank" rel="noopener noreferrer">${esc(NAME_SOURCES[k][0])}</a>`;
  const items = [];
  const koi = /^K(\d{5})\.(\d{2})$/.exec(p.koi || '');
  if (koi) items.push(`<b>KOI-${esc(String(Number(koi[1])))}.${esc(koi[2])}</b>: its Kepler Object of Interest number, given by the
    Kepler team when its signal was first flagged as a possible planet (${src('koi')}).`);
  if (/^Kepler-\d+ ?[a-z]$/.test(p.name) && p.status !== 'candidate') items.push(`<b>${esc(p.name)}</b>: its name since it was
    confirmed${p.year ? ` (${esc(String(p.year))})` : ''}: the number is the star's Kepler number, and the letter is the
    planet's, starting at b (${src('archive')}).`);
  if (p.toi) items.push(`<b>${esc(p.toi)}</b>: its TESS Object of Interest number, given by NASA's TESS team when TESS saw it
    again (${src('archive')}).`);
  if (detail.kepid) items.push(`<b>KIC ${esc(String(detail.kepid))}</b>: its star's number in the Kepler Input Catalog, the list of
    stars Kepler could watch, made before launch (${src('kic')}).`);
  return items.length ? `<h3 class="facts-title">ITS NAMES, AND WHO GAVE THEM</h3><ul class="facts">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
}

function profileRows(p) {
  const v = (x, d, unit = '') => (x == null ? '<span class="unknown">unknown</span>' : `${esc(fmt(x, d))}${unit}`);
  const mass = p.mass == null ? v(null) : `${p.mass_kind === 'estimated' ? '~' : ''}${esc(fmt(p.mass, 2))} x Earth's${
    p.mass_kind === 'estimated' ? ' (estimated from its size, not measured)' : ''}`;
  return [
    ['Size', v(p.radius, 2, " x Earth's")], ['Mass', mass], ['Year', v(p.period, 2, ' days')],
    ['Distance from its star', v(p.sma, 3, ' AU')], ['Temperature', v(p.teq, 0, ' K (if it had no atmosphere)')],
    ['Sunlight', v(p.insol, p.insol != null && p.insol < 10 ? 2 : 0, " x Earth's")],
    ['Found', p.year == null ? v(null) : esc(String(p.year))],
  ].map(([k, val]) => `<tr><th scope="row">${esc(k)}</th><td>${val}</td></tr>`).join('');
}

function renderWorldProfile() {
  const { name: system, detail } = profileSystem, p = detail.planets[profileIndex], n = detail.planets.length;
  const token = ++profileToken;
  const comp = worldComposition(p);
  const refs = comp.refs.map(k => `<a href="${esc(COMPOSITION_REFS[k][1])}" target="_blank" rel="noopener noreferrer">${esc(COMPOSITION_REFS[k][0])}</a>`);
  const status = p.status === 'confirmed' ? 'CONFIRMED PLANET' : p.status === 'candidate' ? 'CANDIDATE' : p.status === 'other' ? 'CONFIRMED PLANET' : '';
  profileDialog.innerHTML = `
    <div class="profile-head">
      <button type="button" class="ghost" id="profile-back" aria-label="Back to ${esc(system)}">← ${esc(system.toUpperCase())}</button>
      <span class="profile-steps">
        <button type="button" class="ghost" id="profile-prev" aria-label="Previous planet in this system"${n < 2 ? ' disabled' : ''}>‹</button>
        <span>${profileIndex + 1} / ${n}</span>
        <button type="button" class="ghost" id="profile-next" aria-label="Next planet in this system"${n < 2 ? ' disabled' : ''}>›</button>
      </span>
    </div>
    <h2 id="planet-view-title">${esc(p.name)}</h2>
    <p class="profile-status">${esc(status)}${p.status === 'candidate' ? ` · ${statusText(p)}` : ''}${p.note && p.status !== 'candidate' ? ` · ${esc(p.note)}` : ''}</p>
    <figure class="profile-figure">
      <canvas width="120" height="120" role="img" aria-label="${esc(`Pixel picture of ${p.name}`)}"></canvas>
      <figcaption>${esc(pictureNote(p))}</figcaption>
    </figure>
    ${worldNames(p, detail)}
    <h3 class="facts-title">WHAT IS MEASURED</h3>
    <table class="profile-facts"><tbody>${profileRows(p)}</tbody></table>
    <h3 class="facts-title">WHAT IT IS MADE OF</h3>
    <p>${esc(comp.text)} <span class="badge">${esc(comp.confidence)}</span></p>
    <p class="note">From: ${esc(comp.evidence)}${refs.length ? ` · ${refs.join(' · ')}` : ''}. A rule from the numbers, not reviewed by a person yet.</p>
    ${p.url ? `<p><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${p.art ? 'NASA: its page' : "NASA's record of it"}</a></p>` : ''}
    <div class="profile-dossier"><p class="status"><img src="loading-still.png" width="40" height="44" alt=""> Loading its ${detail.home ? 'moons' : 'dossier'}...</p></div>`;
  drawProfilePlanet(profileDialog.querySelector('canvas'), p);
  profileDialog.querySelector('#profile-back').addEventListener('click', closeWorldProfile);
  profileDialog.querySelector('#profile-prev').addEventListener('click', () => stepWorldProfile(-1));
  profileDialog.querySelector('#profile-next').addEventListener('click', () => stepWorldProfile(1));
  const slot = profileDialog.querySelector('.profile-dossier');
  const sys = byName.get(system.toLowerCase());
  const fill = () => {
    if (token !== profileToken) return;
    const e = KNOWLEDGE.get(p.name);
    slot.innerHTML = e ? knowledgeWorld(p.name, e, true) : '';
    slot.querySelectorAll('[data-world]').forEach(b => b.addEventListener('click', () => { closeWorldProfile(); lookup(b.dataset.world); }));
  };
  if (sys && !detail.home) loadKnowledge(sys[COL.chunk]).then(fill, () => { if (token === profileToken) slot.innerHTML = ''; });
  else if (detail.home) {   // a Solar System planet: its moons and who found them (OS-4)
    loadProfileMoons().then(() => { if (token === profileToken) slot.innerHTML = profileMoonList(p.name); },
      () => { if (token === profileToken) slot.innerHTML = ''; });
  } else slot.innerHTML = '';
}

// The Solar System's moons, from NASA JPL's Solar System Dynamics (data/moons.js, scripts/knowledge/fetch_moons.py):
// each with the year it was found and who found it, the largest with their size. Loaded the first time it is needed.
let profileMoonsLoad = null;
function loadProfileMoons() {
  if (!profileMoonsLoad) {
    profileMoonsLoad = loadScript('data/moons.js');
    profileMoonsLoad.catch(() => { profileMoonsLoad = null; });
  }
  return profileMoonsLoad;
}
function profileMoonList(planet) {
  const data = window.STARMAP_MOONS, moons = data && data.planets[planet];
  if (!moons || !moons.length) return `<h3 class="facts-title">MOONS</h3><p>None in NASA JPL's table of planetary moons.</p>`;
  const line = ([name, prov, year, by, radius, density]) => `<li><b>${esc(name)}</b>${prov ? ` (${esc(prov)})` : ''}:
    ${year == null ? 'known since prehistory' : `found ${esc(String(year))} by ${esc(by)}`}${
    radius != null ? ` · radius ${esc(fmt(radius, 1))} km` : ''}${density != null ? ` · density ${esc(fmt(density, 2))} g/cm³` : ''}</li>`;
  const big = moons.filter(m => m[4] != null).sort((a, b) => b[4] - a[4]);
  const rest = moons.filter(m => m[4] == null);
  const more = rest.length ? (big.length ? `<details><summary>${esc(plural(rest.length, 'smaller moon'))}, in order of discovery</summary>
      <ul class="facts">${rest.map(line).join('')}</ul></details>` : `<ul class="facts">${rest.map(line).join('')}</ul>`) : '';
  const [disc, phys] = data.urls.map(u => esc(u));
  return `<h3 class="facts-title">MOONS (${esc(fmt(moons.length))}), AND WHO FOUND THEM</h3>
    ${big.length ? `<ul class="facts">${big.map(line).join('')}</ul>` : ''}${more}
    <p class="note">From NASA JPL Solar System Dynamics: <a href="${disc}" target="_blank" rel="noopener noreferrer">discovery
      circumstances</a> and <a href="${phys}" target="_blank" rel="noopener noreferrer">physical parameters</a> (JPL updated
      ${esc(data.jpl_updated)}, read ${esc(data.retrieved)}); names approved by the IAU.</p>`;
}

// The open profile's planet, for the address bar (25-system-controls.js rememberView); '' when closed.
function worldProfileName() {
  return profileDialog.open && profileSystem ? profileSystem.detail.planets[profileIndex].name : '';
}

function stepWorldProfile(d) {
  const n = profileSystem.detail.planets.length;
  profileIndex = (profileIndex + d + n) % n;
  renderWorldProfile();
  profileDialog.querySelector(d < 0 ? '#profile-prev' : '#profile-next').focus();
  rememberView();
}

function openWorldProfile(name, opener = document.activeElement) {
  if (!profileSystem) return false;
  const i = profileSystem.detail.planets.findIndex(p => p.name === name);
  if (i < 0) return false;
  profileIndex = i;
  profileOpener = opener;
  renderWorldProfile();
  if (!profileDialog.open) profileDialog.showModal();
  profileDialog.querySelector('#profile-back').focus();
  rememberView();
  return true;
}

function closeWorldProfile() { if (profileDialog.open) profileDialog.close(); }
profileDialog.addEventListener('close', () => {
  ++profileToken;
  rememberView();
  if (profileOpener && profileOpener.isConnected) profileOpener.focus();
  profileOpener = null;
});
profileDialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(-1); }
  else if (e.key === 'ArrowRight' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(1); }
});
// The table's planet names open their profile (30-info.js marks them data-profile).
info.addEventListener('click', e => {
  const b = e.target.closest('[data-profile]');
  if (b) openWorldProfile(b.dataset.profile, b);
});
