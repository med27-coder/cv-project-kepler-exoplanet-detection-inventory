// ---------------------------------------------------------------- easter eggs: spacecraft and the ISS
// "spacecraft" / "JWST" / "Voyager" / "rovers"...: the Solar System frozen on one real date, with
// the planets and humanity's spacecraft beyond Earth orbit where NASA JPL Horizons puts them
// (scripts/starmap/fetch_spacecraft.py -> data/spacecraft.js, loaded only here). Earth-orbit satellites
// are left out on purpose; "ISS" / "space station" opens the International Space Station instead.
const CRAFT_GENERAL = /^(spacecraft|space ?craft|probes?|space ?probes?|robots|missions|rovers?|mars rovers?|voyagers?)$/i;
const VOYAGERS_QUERY = /^(the )?voyagers?$/i;   // which one? Voyager 1 and Voyager 2 are found separately
// Search words for one spacecraft -> its name in data/spacecraft.js (or a rover's): the view then
// highlights it and shows its pixel art.
// ("the" in front is always allowed; lookup() has already turned hyphens, underscores and dots into spaces.)
const CRAFT_ALIASES = [
  [/^(jwst|(james )?webb( space)?( telescope)?)$/i, 'James Webb Space Telescope'],
  [/^voyager ?(1|i|one)$/i, 'Voyager 1'], [/^voyager ?(2|ii|two)$/i, 'Voyager 2'],
  [/^new horizons( probe| spacecraft)?$/i, 'New Horizons'],
  [/^parker( solar)?( probe)?$/i, 'Parker Solar Probe'], [/^juno( probe)?$/i, 'Juno'], [/^(europa )?clipper$/i, 'Europa Clipper'],
  [/^(soho|solar and heliospheric observatory)$/i, 'SOHO'], [/^euclid( telescope)?$/i, 'Euclid'],
  [/^(solar orbiter|solo)$/i, 'Solar Orbiter'], [/^bepi ?colombo$/i, 'BepiColombo'],
  [/^(juice|jupiter icy moons explorer)$/i, 'JUICE'], [/^lucy( probe)?$/i, 'Lucy'], [/^psyche( probe)?$/i, 'Psyche'],
  [/^osiris ?(apex|rex)$/i, 'OSIRIS-APEX'], [/^(mro|mars reconnaissance orbiter)$/i, 'Mars Reconnaissance Orbiter'],
  [/^(2001 )?(mars )?odyssey$/i, 'Mars Odyssey'], [/^(mars express|mex)$/i, 'Mars Express'],
  [/^(tgo|exomars( tgo| trace gas orbiter)?|trace gas orbiter)$/i, 'ExoMars Trace Gas Orbiter'],
  [/^curiosity( rover)?$/i, 'Curiosity'], [/^(perseverance|percy)( rover)?$/i, 'Perseverance'],
];
const craftFocus = q => { const t = q.replace(/^the /i, ''); return CRAFT_ALIASES.find(([re]) => re.test(t))?.[1] ?? null; };
const CRAFT_QUERY = { test: q => CRAFT_GENERAL.test(q) || craftFocus(q) != null };
const ISS_QUERY = /^(the )?(iss|international space station|space station)$/i;
const CRAFT_SPOT = '#e8f4ff', CRAFT_LABEL = '#9fd8ff', CRAFT_OTHER = '#8fb0a0', CRAFT_SILENT = '#5a6478';

let craftLoad = null;
function loadCraft() {
  if (!craftLoad) {
    craftLoad = loadScript('data/spacecraft.js').then(() => window.STARMAP_SPACECRAFT);
    craftLoad.catch(() => { craftLoad = null; });
  }
  return craftLoad;
}

// Each spacecraft's record and who ran it (OS-5), from NASA's NSSDCA Master Catalog (data/craft-facts.js,
// scripts/knowledge/fetch_craft_facts.py): shown only for craft the explorer has found, so nothing is spoiled.
let craftFactsLoad = null;
function loadCraftFacts() {
  if (!craftFactsLoad) {
    craftFactsLoad = loadScript('data/craft-facts.js').then(() => window.STARMAP_CRAFT_FACTS);
    craftFactsLoad.catch(() => { craftFactsLoad = null; });
  }
  return craftFactsLoad;
}
function craftRecords(found, facts, focus) {
  const items = found.map(c => {
    const r = facts.craft[c.name];
    if (!r) {
      return facts.no_record.includes(c.name) ? `<details${c.name === focus ? ' open' : ''}><summary>${esc(c.name)}</summary>
        <p>No record in NASA's NSSDCA catalogue (an ESA-led mission): see <a href="${esc(c.url)}" target="_blank"
        rel="noopener noreferrer">its agency's page</a>.</p></details>` : '';
    }
    const facts1 = [['Launched', r.launched], ['Rocket', r.vehicle], ['From', r.site], ['Mass at launch', r.mass]]
      .filter(([, v]) => v).map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join('');
    const team = r.people.length ? `<p><b>THE TEAM, AS NASA LISTS IT.</b> ${r.people.map(([name, role, from]) =>
      `${esc(name)} (${esc(role)}${from ? `, ${esc(from)}` : ''})`).join('; ')}.</p>` : '';
    return `<details${c.name === focus ? ' open' : ''}><summary>${esc(c.name)}</summary>
      <ul class="facts">${facts1}${r.agencies.length ? `<li><b>Funded by:</b> ${r.agencies.map(esc).join('; ')}</li>` : ''}</ul>${team}
      <p class="note">NASA NSSDCA record <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.id)}</a>
        ("${esc(r.title)}"), read ${esc(facts.retrieved)}.</p></details>`;
  }).join('');
  return items ? `<h3 class="facts-title">MISSION RECORDS, AND WHO RAN THEM</h3>${items}` : '';
}

// Radius on screen for a distance from the Sun, matching the planets in either view mode.
function screenRadius(sc, au) {
  return sview.mode === 'true' ? au * sc.pxPerAU * sview.zoom : sc.logR(au) * sview.zoom;
}

// Spacecraft you haven't found yet are nameless flashing lights; searching a name reveals one for good
// (docs/plans/FLEET_CLOSEUPS.md). Everything shows once GRAND TOUR is earned.
const CRAFT_EGG = { 'Voyager 2': 'voyager2' };   // the twins share a sprite but are two easter eggs
const craftEggId = name => CRAFT_EGG[name] || CRAFT_SPRITE[name];
const craftEgg = c => craftEggId(c.name);
const craftFound = c => Boolean(progress.ach['grand-tour'] || progress.eggs[craftEgg(c)]);
const craftFoundByName = name => craftFound({ name });
// "Where" for a spacecraft still hidden, with any word of its name blanked ("asteroid Psyche" gives Psyche away).
const COMMON_WORDS = new Set(['mars', 'space', 'telescope', 'solar', 'probe', 'orbiter', 'trace', 'gas']);   // not giveaways
const hiddenWhere = c => c.name.split(/[\s-]+/).filter(w => w.length >= 4 && !COMMON_WORDS.has(w.toLowerCase()))
  .reduce((text, w) => text.replace(new RegExp(`\\b${w.replace(/[^A-Za-z0-9]/g, '')}\\b`, 'gi'), '???'), c.where);

// Found spacecraft as blinking crosses with labels that don't overlap (nearer the Sun wins; a searched-for
// spacecraft, `focus`, comes first and is drawn in yellow); the rest as flashing lights, no name.
function drawCraft(sc, crafts, seconds, focus, others = []) {
  const boxes = [];
  const free = (x, y, w) => !boxes.some(b => x < b[0] + b[2] + 2 && x + w + 2 > b[0] && Math.abs(y - b[1]) < 7);
  const marsCrew = crafts.filter(c => c.where === 'orbiting Mars' && craftFound(c));
  const order = [...crafts.filter(c => c.name === focus), ...crafts.filter(c => c.name !== focus)];
  for (const c of order) {
    const mine = c.name === focus;
    const R = screenRadius(sc, c.r_au), a = c.lon * Math.PI / 180;
    const x = Math.round(sc.cx + R * Math.cos(a)), y = Math.round(sc.cy + R * TILT * Math.sin(a));
    if (x < -2 || x > SW + 2 || y < -2 || y > SH - STRIP) continue;
    if (!mine && !craftFound(c)) {   // a flashing light: a bright pulse with rays, never a name
      const pulse = REDUCED_MOTION ? 1 : (Math.sin(seconds * 6 + c.lon * 3) + 1) / 2;
      sctx.fillStyle = pulse > 0.5 ? '#ffffff' : '#9fd8ff';
      sctx.fillRect(x, y, 1, 1);
      if (pulse > 0.35) {
        sctx.fillStyle = pulse > 0.75 ? '#9fd8ff' : '#3a5a8a';
        for (const k of pulse > 0.75 ? [1, 2] : [1]) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) sctx.fillRect(x + dx, y + dy, 1, 1);
      }
      continue;
    }
    const on = REDUCED_MOTION || Math.sin(seconds * 4 + c.lon) > -0.5;
    sctx.fillStyle = mine ? '#ffd34d' : on ? CRAFT_SPOT : '#6f86a8';
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) sctx.fillRect(x + dx, y + dy, 1, 1);
    const label = mine ? c.label
      : c.where === 'orbiting Mars' ? (c === marsCrew[0] ? `${marsCrew.length} ORBITERS` : null) : c.label;
    if (!label) continue;
    const w = textWidth(label), lx = x + 3, ly = y - 7;
    if (lx + w < SW && ly > 0 && free(lx, ly, w)) {
      pixelText(sctx, label, lx, ly, mine ? '#ffd34d' : CRAFT_LABEL);
      boxes.push([lx, ly, w]);
    }
  }
  for (const c of others) {   // HX-2: more explorers, not easter eggs: a steady dim dot, named where there is room
    const R = screenRadius(sc, c.r_au), a = c.lon * Math.PI / 180;
    const x = Math.round(sc.cx + R * Math.cos(a)), y = Math.round(sc.cy + R * TILT * Math.sin(a));
    if (x < -2 || x > SW + 2 || y < -2 || y > SH - STRIP) continue;
    sctx.fillStyle = c.tracked ? CRAFT_OTHER : CRAFT_SILENT;
    sctx.fillRect(x, y, 1, 1); sctx.fillRect(x + 1, y, 1, 1);
    if (R < 40) continue;   // crowded near the Sun: a dot only, named once the explorer zooms in (screen pixels)
    const w = textWidth(c.label), lx = x + 3, ly = y - 7;
    if (lx + w < SW && ly > 0 && free(lx, ly, w)) {
      pixelText(sctx, c.label, lx, ly, c.tracked ? CRAFT_OTHER : CRAFT_SILENT);
      boxes.push([lx, ly, w]);
    }
  }
}

// HX-2: the explorers the map draws that are not easter eggs (data.others), always named. A retired or silent one is
// where JPL's last trajectory predicts it, and says so.
function otherCraftTable(data) {
  const others = data.others || [];
  if (!others.length) return '';
  const rows = [...others].sort((a, b) => b.r_au - a.r_au).map(c => `<tr>
      <td><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name)}</a></td>
      <td>${esc(c.where)}${c.tracked ? '' : ' <span class="dim">(no longer tracked: where JPL predicts it)</span>'}</td>
      <td class="num">${fmt(c.r_au, c.r_au < 10 ? 2 : 0)}</td><td class="num">${esc(c.launched)}</td><td>${esc(c.agency)}</td></tr>`).join('');
  return `<h3 class="facts-title">MORE EXPLORERS ON THE MAP</h3>
    <p>The dim dots: ${esc(fmt(others.length))} more craft where NASA JPL Horizons puts them, from every agency (the
      grey ones are retired or silent). Every craft that ever left Earth orbit: search EXPLORERS.</p>
    <div class="table-wrap other-craft"><table>
      <thead><tr><th>Spacecraft</th><th>Where</th><th class="num">From the Sun (AU)</th><th class="num">Launched</th>
        <th>Agency</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// Top-left panel: the searched-for spacecraft's pixel art, or every spacecraft in turn (3 s each).
function drawCraftInset(gallery, focus, seconds) {
  if (!gallery.length) return;
  const pick = focus ? gallery.find(g => g.name === focus)
    : gallery[REDUCED_MOTION ? 0 : Math.floor(seconds / 3) % gallery.length];
  if (!pick) return;
  const [w, h] = spriteSize(pick.key);
  const px = Math.max(1, Math.min(3, Math.floor(58 / w), Math.floor(30 / h)));
  const bw = Math.max(w * px, textWidth(pick.label)) + 6, bh = h * px + 13;
  sctx.fillStyle = '#0b1024';
  sctx.fillRect(2, 2, bw, bh);
  sctx.fillStyle = '#2b3566';
  sctx.fillRect(2, 2, bw, 1); sctx.fillRect(2, 2 + bh, bw, 1); sctx.fillRect(2, 2, 1, bh); sctx.fillRect(1 + bw, 2, 1, bh);
  craftSprite(sctx, pick.key, 2 + Math.floor((bw - w * px) / 2), 5, px);
  pixelText(sctx, pick.label, 5, 7 + h * px, focus ? '#ffd34d' : CRAFT_LABEL);
}

function craftTable(data, focus) {
  const delay = min => (min < 1 ? `${fmt(min * 60)} s` : min < 120 ? `${fmt(min)} min` : `${fmt(min / 60, 1)} h`);
  const rows = [...data.spacecraft].sort((a, b) => b.r_au - a.r_au).map(c => !craftFound(c) && c.name !== focus ? `
    <tr class="unfound"><td aria-hidden="true">?</td><td>??? · find it by name</td>
      <td>${esc(hiddenWhere(c))}</td><td class="num">${fmt(c.r_au, c.r_au < 10 ? 2 : 0)}</td>
      <td class="num">${delay(c.light_min)}</td><td colspan="2" class="clue">${esc(EGG.get(craftEgg(c))?.clue || '')}</td></tr>` : `
    <tr${c.name === focus ? ' class="focus"' : ''}><td>${spriteIcon(CRAFT_SPRITE[c.name])}</td>
      <td><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name)}</a></td>
      <td>${esc(c.where)}</td><td class="num">${fmt(c.r_au, c.r_au < 10 ? 2 : 0)}</td>
      <td class="num">${delay(c.light_min)}</td><td class="num">${esc(c.launched)}</td><td>${esc(c.agency)}</td></tr>`).join('');
  return `
    <div class="table-wrap"><table>
      <thead><tr><th><span class="visually-hidden">Picture</span></th><th>Spacecraft</th><th>Where</th><th class="num">From the Sun (AU)</th>
        <th class="num">Signal delay</th><th class="num">Launched</th><th>Agency</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function showSpacecraft(updateHash = true, query = '') {
  selected = null;
  const token = ++selectToken, focus = craftFocus(query);
  title.textContent = focus ? focus.toUpperCase() : 'SPACECRAFT';
  info.innerHTML = '<p class="status">Loading positions…</p>';
  if (updateHash) history.replaceState(null, '', focus ? '#' + encodeURIComponent(query) : '#Spacecraft');
  loadCraft().then(data => {
    if (token !== selectToken) return;
    const rovers = data.rovers.map(r => !craftFound(r) && r.name !== focus
      ? `<li class="unfound">??? · a rover on Mars, still to be found by name. ${esc(EGG.get(craftEgg(r))?.clue || '')}</li>`
      : `<li${r.name === focus ? ' class="focus"' : ''}>${spriteIcon(CRAFT_SPRITE[r.name])} <b><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)}</a></b>
      (${esc(r.agency)}): landed in ${esc(r.site)} on ${esc(r.landed)}${r.note ? `; ${esc(r.note)}` : ''}.</li>`).join('');
    info.innerHTML = `
      <p class="big">★ HUMANITY'S ROBOTS ★</p>
      <p>Where our spacecraft beyond Earth orbit were on <b>${esc(data.date)}</b>, from NASA JPL's Horizons system
         (the planets are frozen at their real positions that day too). Spacecraft you've found are white crosses
         with their names; the <b>flashing lights</b> are the ones still to find: search a name to reveal one
         (${fmt(data.spacecraft.filter(craftFound).length)} of ${fmt(data.spacecraft.length)} found). Press FIT to zoom
         out to the Voyagers, or TRUE SCALE and zoom into Earth to find the telescopes at L1 and L2. Satellites
         orbiting Earth are left out; try searching <b>ISS</b>.</p>
      ${focus ? `<p>Found <b>${esc(focus)}</b>: it's the yellow cross${
        data.rovers.some(r => r.name === focus) ? ' on Mars' : ''}, highlighted in the table, with its pixel art
        in the corner of the drawing.</p>` : ''}
      ${craftTable(data, focus)}
      ${otherCraftTable(data)}
      <h3 class="facts-title">ON MARS</h3>
      <ul class="facts">${rovers}</ul>
      <div class="craft-records"></div>
      <p class="note">Signal delay = how long radio (light) takes to travel between Earth and the spacecraft ·
        sources: ${esc(data.source)}, NASA and ESA mission pages · pixel art drawn from official NASA images
        (and ESA's designs for JUICE and BepiColombo) · you found an easter egg!</p>`;
    paintSpriteIcons(info);
    const found = [...data.spacecraft, ...data.rovers].filter(c => craftFound(c) || c.name === focus);
    loadCraftFacts().then(facts => {
      const slot = info.querySelector('.craft-records');
      if (token === selectToken && slot) slot.innerHTML = craftRecords(found, facts, focus);
    }, () => {});
    const sc = buildScene({ ...SOLAR, planets: SOLAR.planets.map(p => ({ ...p, ecc: 0 })) });
    sc.planets.forEach((p, i) => {   // real positions on that date: ecliptic longitude, circular orbits
      const lon = data.planets[SOLAR.planets[i].name]?.lon ?? 0;
      Object.assign(p, { phase: lon * Math.PI / 180, cosw: 1, sinw: 0 });
    });
    sc.frozen = true;
    const gallery = [...data.spacecraft, ...data.rovers]
      .filter(c => CRAFT_SPRITE[c.name] && craftFound(c))
      .filter((c, i, found) => found.findIndex(o => CRAFT_SPRITE[o.name] === CRAFT_SPRITE[c.name]) === i)   // one per sprite
      .map(c => ({ name: c.name, key: CRAFT_SPRITE[c.name],
                   label: c.name.startsWith('Voyager') && craftFoundByName('Voyager 1') && craftFoundByName('Voyager 2') ? 'VOYAGER 1 AND 2' : c.name.toUpperCase() }));
    if (focus) {   // the second Voyager shares the first's sprite
      const own = gallery.find(g => g.name === focus) || { name: focus, key: CRAFT_SPRITE[focus] };
      Object.assign(own, { label: focus.toUpperCase() });
      if (!gallery.includes(own)) gallery.push(own);
    }
    sc.overlay = seconds => { drawCraft(sc, data.spacecraft, seconds, focus, data.others || []); drawCraftInset(gallery, focus, seconds); };
    sc.reach = () => Math.max(...[...data.spacecraft, ...(data.others || [])].map(c => screenRadius(sc, c.r_au)));
    setScene(sc);
  }, () => { if (token === selectToken) info.innerHTML = '<p>Spacecraft positions could not be loaded; check your connection.</p>'; });
}

// The station on its orbit, 11 x 5 pixels centred on (x, y): copper solar wings on the truss, modules
// in the middle (the full-size sprite is CRAFT_ART.iss, shown in the card's corner).
const ISS_SMALL = ['c.c.....c.c', 'C.C.....C.C', 'mmmmmmmmmmm', 'c.c.lwl.c.c', 'C.C.....C.C'];
function issSprite(ctx, x, y) {
  x = Math.round(x) - 5; y = Math.round(y) - 2;
  ISS_SMALL.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    ctx.fillStyle = CRAFT_INK[ch];
    ctx.fillRect(x + i, y + j, 1, 1);
  }));
}

// The International Space Station: a pixel Earth with the station on a to-scale orbit (sped up).
const EARTH_R_PX = 34, ISS_ALT_KM = 400, EARTH_KM = 6371, ISS_ORBIT_S = 12;   // 92-minute orbit in 12 s
function drawISS(seconds) {
  sctx.fillStyle = '#070b1a';
  sctx.fillRect(0, 0, SW, SH);
  for (let k = 0; k < 70; k++) {
    sctx.fillStyle = k % 7 === 0 ? '#4a5590' : '#1e2550';
    sctx.fillRect(Math.floor(hash('bg' + k) * SW), Math.floor(hash('y' + k) * SH), 1, 1);
  }
  const t = REDUCED_MOTION ? 0 : seconds, cx = CX, cy = Math.round(SH / 2);
  const R = EARTH_R_PX * (EARTH_KM + ISS_ALT_KM) / EARTH_KM;     // the orbit really is this close
  const tiltOrbit = 0.45, turn = -0.35;
  const at = th => {
    const x = R * Math.cos(th), y = R * tiltOrbit * Math.sin(th);
    return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn), Math.sin(th) < 0];
  };
  const theta = (t / ISS_ORBIT_S) * 2 * Math.PI;
  const orbit = (behind) => {
    sctx.fillStyle = '#3a4888';
    for (let k = 0; k < 120; k += 2) {
      const [x, y, back] = at((k / 120) * 2 * Math.PI);
      if (back === behind && (!back || Math.hypot(x - cx, y - cy) > EARTH_R_PX + 0.5)) sctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  };
  const station = (x, y) => issSprite(sctx, x, y);
  const [ix, iy, behind] = at(theta);
  const hidden = behind && Math.hypot(ix - cx, iy - cy) <= EARTH_R_PX + 1;
  orbit(true);
  if (behind && !hidden) station(ix, iy);
  solarPlanet(sctx, cx, cy, { art: 'earth', size: EARTH_R_PX, seed: 'iss', noMoon: true }, -0.9, -0.3, t * 0.4);
  drawIssMeteor(cx, cy, t);
  orbit(false);
  if (!behind) station(ix, iy);
  if (!hidden) pixelText(sctx, 'ISS', Math.round(ix) + 7, Math.round(iy) - 8, '#ffd34d');
  drawCraftInset([{ name: 'ISS', key: 'iss', label: 'THE STATION' }], 'ISS', seconds);
  pixelText(sctx, 'ORBIT 92 MIN', 4, SH - 9, '#5a6a8a');
}

// Meteors seen from orbit (docs/plans/done/SKY_EVENTS_DRAFTS.md, version A): over the night side, the thin green airglow
// (oxygen glowing 90-100 km up) hugs the edge of the Earth, and now and then a meteor burns through it, 80-120 km up:
// a green-white head (magnesium, nickel), a trail cooling to yellow (sodium) and red (the air itself), a last flare,
// and a green train that lingers. Click one while it burns to catch it: METEOR CATCHER at ten.
const METEOR_S = 1.6, METEOR_GAP = [20, 45];   // seconds burning; seconds between meteors
let issMeteor = null, issMeteorNext = 8, issMeteorBurst = null, issClock = 0;
function issMeteorHead(m) {   // where the head is now, along its short path skimming the limb
  const f = Math.min(1, m.age / METEOR_S), a = m.phi + m.dir * 0.3 * f, r = EARTH_R_PX + 3 - 1.5 * f;
  return [m.cx + r * Math.cos(a), m.cy + r * Math.sin(a) * 0.98, a, r];
}
function drawIssMeteor(cx, cy, t) {
  const dt = Math.min(0.25, Math.max(0, t - issClock));
  issClock = t;
  // the night side: the Sun lights the Earth from the upper left, so the far right is in darkness
  const L = [-0.9, -0.3, 0.45], ln = Math.hypot(...L);
  for (let dy = -EARTH_R_PX; dy <= EARTH_R_PX; dy++) {
    for (let dx = -EARTH_R_PX; dx <= EARTH_R_PX; dx++) {
      const q = (dx * dx + dy * dy) / (EARTH_R_PX * EARTH_R_PX);
      if (q > 1) continue;
      const d = (dx * L[0] + dy * L[1] + Math.sqrt(1 - q) * EARTH_R_PX * L[2]) / (EARTH_R_PX * ln);
      if (d > 0.12) continue;
      sctx.fillStyle = d < -0.05 ? 'rgba(4, 7, 22, 0.62)' : 'rgba(4, 7, 22, 0.3)';   // a soft terminator
      sctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
  // the airglow: a faint green rim over the night side
  for (let a = -1.25; a <= 1.25; a += 0.03) {
    if (hash(`ag${Math.round(a * 33)}`) < 0.25) continue;
    sctx.fillStyle = Math.abs(a) < 0.8 ? '#2f8a5a' : '#1f5a40';
    sctx.fillRect(Math.round(cx + (EARTH_R_PX + 1) * Math.cos(a + 0.3)), Math.round(cy + (EARTH_R_PX + 1) * Math.sin(a + 0.3)), 1, 1);
  }
  if (REDUCED_MOTION) return;
  if (!issMeteor && t >= issMeteorNext) {
    issMeteor = { cx, cy, age: 0, phi: 0.3 + (Math.random() - 0.5) * 1.6, dir: Math.random() < 0.5 ? -1 : 1 };
    issMeteorNext = t + METEOR_S + METEOR_GAP[0] + Math.random() * (METEOR_GAP[1] - METEOR_GAP[0]);
  }
  if (issMeteor) {
    const m = issMeteor;
    m.age += dt;
    const fade = Math.max(0, (m.age - METEOR_S) / 1.4);   // the train lingers after the meteor is gone
    if (fade >= 1) issMeteor = null;
    else {
      const [hx, hy, a] = issMeteorHead(m), trail = Math.min(10, 3 + m.age * 7);
      const back = [-Math.sin(a) * m.dir, Math.cos(a) * m.dir * 0.98];   // the way it came, along the limb
      for (let k = 1; k <= 9; k++) {   // the train: faint green where it has been
        if (fade > k / 9) continue;
        sctx.fillStyle = k % 2 ? '#2f8a5a' : '#3fbf7a';
        sctx.fillRect(Math.round(hx + back[0] * (trail + k)), Math.round(hy + back[1] * (trail + k)), 1, 1);
      }
      if (m.age < METEOR_S) {
        const ink = ['#eafff2', '#9dffc4', '#ffe27a', '#ffd34d', '#ff9a3c', '#e0602f', '#a83a22'];
        for (let k = 0; k < trail; k++) {
          sctx.fillStyle = ink[Math.min(ink.length - 1, Math.floor(k * ink.length / trail))];
          sctx.fillRect(Math.round(hx + back[0] * k), Math.round(hy + back[1] * k), 1, 1);
        }
        sctx.fillStyle = '#eafff2'; sctx.fillRect(Math.round(hx), Math.round(hy), 2, 2);   // the bright head
        if (m.age > METEOR_S * 0.7) {   // the flare as it breaks up
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(Math.round(hx) - 1, Math.round(hy), 3, 1); sctx.fillRect(Math.round(hx), Math.round(hy) - 1, 1, 3);
        }
      }
    }
  }
  if (issMeteorBurst) {   // the catch: a sparkle and the running count
    const b = issMeteorBurst;
    b.age += dt;
    if (b.age > 2) issMeteorBurst = null;
    else {
      sctx.fillStyle = b.age % 0.3 < 0.15 ? '#ffffff' : '#9dffc4';
      for (const [dx, dy] of [[0, -3], [0, 3], [-3, 0], [3, 0], [-2, -2], [2, 2], [2, -2], [-2, 2]]) sctx.fillRect(Math.round(b.x + dx * (1 + b.age)), Math.round(b.y + dy * (1 + b.age)), 1, 1);
      const label = `METEOR ${b.n}`;
      pixelText(sctx, label, Math.min(SW - textWidth(label) - 2, Math.round(b.x) + 6), Math.round(b.y) - 10, '#9dffc4');
    }
  }
}
function catchIssMeteor(px, py) {   // a generous target: it is small and quick
  if (!issMeteor || issMeteor.age >= METEOR_S) return false;
  const [hx, hy] = issMeteorHead(issMeteor);
  if (Math.hypot(px - hx, py - hy) > 9) return false;
  issMeteor = null;
  progress.meteors += 1;
  saveProgress();
  issMeteorBurst = { x: hx, y: hy, age: 0, n: progress.meteors };
  achieve('shooting-star');
  if (progress.meteors >= 10) achieve('meteor-catcher');
  return true;
}
// Browser tests can light a meteor at once (only under automation: no achievements for free).
if (navigator.webdriver) {
  window.__issMeteor = () => {   // returns where its head is, in scene pixels
    issMeteor = { cx: CX, cy: Math.round(SH / 2), age: 0.5, phi: 0.3, dir: 1 };
    issMeteorNext = Infinity;
    return issMeteorHead(issMeteor).slice(0, 2);
  };
}

function showISS(updateHash = true) {
  selected = null;
  ++selectToken;
  title.textContent = 'INTERNATIONAL SPACE STATION';
  info.innerHTML = `
    <p class="big">★ PEOPLE LIVE UP HERE ★</p>
    <p>The International Space Station, drawn to scale: its orbit is only about 400 km above the ground, so close it
       almost touches the pixel Earth. The animation is sped up about 460 times.</p>
    <ul class="facts">
      <li>Continuously crewed since <b>November 2000</b>.</li>
      <li>Built and run by <b>five space agencies from 15 countries</b>: NASA, Roscosmos, ESA, JAXA and CSA.</li>
      <li>Circles Earth about every <b>90 minutes</b>, <b>16 times a day</b>, at about five miles (8 km) per second.</li>
      <li><b>109 m</b> end to end (about a football field) and about <b>420 tonnes</b>.</li>
      <li>You can see it with your own eyes: it's the brightest moving "star" after sunset or before dawn.</li>
      <li>Astronauts see meteors from above: watch the night side, where a thin green airglow hugs the Earth, and
        click a meteor while it burns to catch it.</li>
    </ul>
    <p>${['https://www.nasa.gov/international-space-station/|NASA: the space station',
          'https://spotthestation.nasa.gov/|NASA Spot the Station: when it passes over you']
      .map(s => s.split('|')).map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join(' · ')}</p>
    <p class="note">Sources: NASA space station facts and figures · the orbit shown is illustrative, not the
      live position · you found an easter egg!</p>`;
  issMeteor = null;
  issMeteorNext = performance.now() / 1000 + 5 + Math.random() * 10;   // the first one soon after you arrive
  setScene({ custom: drawISS, onTap: catchIssMeteor });
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
  if (updateHash) history.replaceState(null, '', '#ISS');
}
