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
  // The radius that goes with the mass (NASA's, same row: mass_radius), not the KOI table's from another study.
  const rad = p.mass_radius ?? p.radius;
  if (p.mass != null && rad != null && p.mass_kind === 'measured') {
    const rho = 5.51 * p.mass / rad ** 3;   // g/cm3, from Earth's mean density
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

// IF YOU COULD GO THERE: what its numbers would feel like, worked out from NASA's values in front of the reader.
// Each line says how sure it is: KNOWN (arithmetic on measured values), ESTIMATE (a value NASA itself estimated, such
// as a mass from size alone, or a temperature that ignores the atmosphere) or LIKELY (a general rule, with its source).
// Never a guess beyond them, and never "habitable" or "life" (knowledge/README.md).
const VISIT_REFS = {
  venus: ['NASA Venus fact sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html'],
  voyager: ['NASA: Voyager 1 travels about 17 km each second', 'https://science.nasa.gov/mission/voyager/'],
};
const KM_PER_PC = 3.0857e13, VOYAGER_KM_S = 17, SECONDS_PER_YEAR = 3.156e7;
function starColourWord(teff) {
  if (teff == null) return '';
  return teff < 3900 ? 'a red' : teff < 5200 ? 'an orange' : teff < 6000 ? 'a yellow-white, Sun-like' : 'a white, hotter-than-the-Sun';
}
function lightLeft(ly, now) {
  const year = Math.round(now - ly);
  if (ly < 2000) return `around the year ${year}`;
  if (ly < 12000) return `around ${fmt(-year)} BC${ly > PYRAMID_LY ? ', before the Great Pyramid of Giza was built' : ''}`;
  return `about ${fmt(Math.round(ly / 1000))} thousand years ago`;
}
function worldVisit(p, detail) {
  const lines = [];
  const add = (tag, text, ref) => lines.push({ tag, text, ref });
  const gasGiant = p.radius != null && p.radius >= 6;
  // Gravity: mass over radius squared, in Earth units; the radius that goes with the mass (see worldComposition).
  const rad = p.mass_radius ?? p.radius;
  if (p.mass != null && rad != null && p.mass_kind === 'upper limit') {
    add('LIMIT', `Gravity: at most ${fmt(p.mass / rad ** 2, 1)} times Earth's. Its mass is only known to be below ${fmt(p.mass, 1)} Earth masses, so the real pull could be much weaker.`);
  } else if (p.mass != null && rad != null && p.mass_kind !== 'lower limit') {
    const g = p.mass / rad ** 2, est = p.mass_kind === 'estimated';
    const where = gasGiant ? 'at the top of its clouds (a planet this big has no solid ground there)' : 'on its surface';
    const feel = g >= 1.15 ? `Everything would feel ${fmt(g, 1)} times as heavy: a 10 kg backpack would feel like ${fmt(10 * g)} kg, and a jump that lifts you 50 cm on Earth would lift you ${fmt(50 / g)} cm.${g >= 2.5 ? ' Walking would be hard work; rolling might be easier.' : ''}`
      : g <= 0.85 ? `You would feel light: ${fmt(g, 2)} times your Earth weight. A jump that lifts you 50 cm on Earth would lift you ${fmt(50 / g)} cm.`
        : `About the same as on Earth (${fmt(g, 2)} times).`;
    add(est ? 'ESTIMATE' : 'KNOWN', `Gravity ${where}: ${feel}${est ? ' (Its mass is estimated from its size, not measured.)' : ''}`);
  }
  // The year: its orbital period.
  if (p.period != null) {
    const hours = p.period * 24;
    const length = hours < 48 ? `${fmt(hours, 1)} hours` : `${fmt(p.period, p.period < 10 ? 1 : 0)} Earth days`;
    const age = 12 * 365.25 / p.period;
    add('KNOWN', `A year here lasts ${length}. ${age >= 1 ? `Someone 12 years old on Earth would be ${fmt(age)} in its years${hours < 48 ? `: a birthday every ${fmt(hours, 1)} hours` : ''}.`
      : `Someone 12 years old on Earth would not have had a first birthday here yet: one year lasts ${fmt(p.period / 365.25, 1)} Earth years.`}`);
  }
  // Temperature, with the honest caveat: an atmosphere changes everything (Venus).
  if (p.teq != null) {
    const c = p.teq - 273;
    const like = c >= 1538 ? 'hot enough to melt iron (1,538 °C)' : c >= 660 ? 'hot enough to melt aluminium (660 °C)'
      : c >= 327 ? 'hot enough to melt lead (327 °C)' : c >= 100 ? 'hotter than boiling water'
        : c >= 0 ? 'between the freezing and boiling points of water' : c >= -78 ? 'below freezing'
          : c >= -196 ? 'colder than dry ice (-78 °C)' : 'colder than liquid nitrogen (-196 °C)';
    add('ESTIMATE', `About ${fmt(c)} °C if it had no atmosphere: ${like}. An atmosphere can change this a lot: Venus would be about -40 °C by the same sum, but its thick air keeps its surface at 464 °C.`, 'venus');
  }
  // Its star in the sky: apparent width (star radius over distance, in Sun-from-Earth units) and colour.
  if (detail.srad != null && p.sma != null && !detail.home) {
    const wide = detail.srad / p.sma;
    const size = wide >= 1.3 ? `${fmt(wide, 1)} times as wide as the Sun looks from Earth` : wide <= 0.77 ? `${fmt(1 / wide, 1)} times smaller than the Sun looks from Earth` : 'about as wide as the Sun looks from Earth';
    add('KNOWN', `In its sky, ${starColourWord(detail.teff) || 'its'} star would look ${size}${p.insol != null ? `, shining ${p.insol >= 10 ? fmt(p.insol) : fmt(p.insol, 2)} times as strongly as the Sun on Earth` : ''}.`);
  }
  // Size: how many Earths would fit inside.
  if (p.radius != null && p.radius >= 1.3) add('KNOWN', `About ${fmt(p.radius ** 3)} Earths would fit inside it${p.radius >= 6 ? ` (Jupiter holds about 1,400)` : ''}.`);
  // The trip: light-travel time and Voyager 1's speed.
  if (detail.dist_pc != null && !detail.home) {
    const ly = detail.dist_pc * LY_PER_PC, yrs = detail.dist_pc * KM_PER_PC / (VOYAGER_KM_S * SECONDS_PER_YEAR);
    add('KNOWN', `It is about ${fmt(ly)} light-years away: the starlight reaching us tonight left it ${lightLeft(ly, new Date().getFullYear())}. Voyager 1, our fastest-travelling probe leaving the Solar System, would need about ${fmt(Math.round(yrs / 1e6))} million years to get there.`, 'voyager');
  }
  if (!lines.length) return '';
  const ref = k => `<a href="${esc(VISIT_REFS[k][1])}" target="_blank" rel="noopener noreferrer">${esc(VISIT_REFS[k][0])}</a>`;
  return `<h3 class="facts-title">IF YOU COULD GO THERE</h3><ul class="facts">${lines.map(l =>
    `<li>${esc(l.text)} <span class="badge">${esc(l.tag)}</span>${l.ref ? ` <span class="note">(${ref(l.ref)})</span>` : ''}</li>`).join('')}</ul>
    <p class="note">Worked out from the measured values above (NASA Exoplanet Archive, Kepler). KNOWN: arithmetic on measured
      values. ESTIMATE: it rests on a value NASA estimated, or on a temperature that ignores the atmosphere. LIMIT: NASA's
      table gives only a bound.</p>`;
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
  const how = { estimated: ['~', ' (estimated from its size, not measured)'], 'upper limit': ['at most ', ' (an upper limit: not yet measured exactly)'],
    'lower limit': ['at least ', ' (a lower limit: not yet measured exactly)'] }[p.mass_kind] || ['', ''];
  const mass = p.mass == null ? v(null) : `${how[0]}${esc(fmt(p.mass, 2))} x Earth's${how[1]}`;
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
  delete profileDialog.dataset.moon;   // a moon's page (30e-moon-page.js) gives way to its planet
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
    ${worldStudiesHtml(p)}
    ${worldVisit(p, detail)}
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
    loadProfileMoons().then(() => {
      if (token !== profileToken) return;
      slot.innerHTML = `${profileMoonList(p.name)}<div class="flight-log"></div>`;
      slot.querySelectorAll('[data-moon]').forEach(b => b.addEventListener('click', () => openMoonPage(b.dataset.moon)));
      fillFlightLog(slot.querySelector('.flight-log'), p.name, null, () => token === profileToken);   // 30g (SSR-3)
    },
      () => { if (token === profileToken) slot.innerHTML = ''; });
  } else slot.innerHTML = '';
}

// The Solar System's moons, from NASA JPL's Solar System Dynamics (data/moons.js, scripts/knowledge/fetch_moons.py):
// each with the year it was found and who found it, the largest with their size. Loaded the first time it is needed.
let profileMoonsLoad = null;
function loadProfileMoons() {
  if (!profileMoonsLoad) {
    profileMoonsLoad = Promise.all([loadScript('data/moons.js'), loadScript('data/solar.js')]);   // solar.js: moon pages
    profileMoonsLoad.catch(() => { profileMoonsLoad = null; });
  }
  return profileMoonsLoad;
}
function profileMoonList(planet) {
  const data = window.STARMAP_MOONS, moons = data && data.planets[planet];
  const dwarf = window.STARMAP_SOLAR && window.STARMAP_SOLAR.dwarf_moons && window.STARMAP_SOLAR.dwarf_moons[planet];
  if ((!moons || !moons.length) && dwarf) {   // SSR-5: JPL's tables list only the planets' and Pluto's moons
    const [name, url] = window.STARMAP_SOLAR.sources[dwarf.source];
    return `<h3 class="facts-title">MOONS (${esc(fmt(dwarf.moons.length))})</h3>
      <ul class="facts">${dwarf.moons.map(m => `<li><b>${esc(m)}</b></li>`).join('')}</ul>
      <p>${dwarf.lines.map(l => `"${esc(l)}"`).join(' ')}</p>
      <p class="note">Quoted word for word from <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>.</p>`;
  }
  if (!moons || !moons.length) return `<h3 class="facts-title">MOONS</h3><p>None in NASA JPL's table of planetary moons.</p>`;
  const line = ([name, prov, year, by, radius, density]) => `<li><b>${esc(name)}</b>${prov ? ` (${esc(prov)})` : ''}${
    moonHasPage(name) ? ` <button type="button" class="ghost moon-open" data-moon="${esc(name)}" aria-label="Open ${esc(name)}'s page">OPEN</button>` : ''}:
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
  if (profileDialog.dataset.moon) return;   // a moon's page has no next or previous planet
  if (e.key === 'ArrowLeft' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(-1); }
  else if (e.key === 'ArrowRight' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(1); }
});
// The table's planet names open their profile (30-info.js marks them data-profile).
info.addEventListener('click', e => {
  const b = e.target.closest('[data-profile]');
  if (b) openWorldProfile(b.dataset.profile, b);
});
