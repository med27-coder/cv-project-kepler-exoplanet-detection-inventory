// ---------------------------------------------------------------- the discovery telescopes (HX-1)
// "telescopes" / "TESS" / "Gaia" / "CoRoT"...: every telescope in space that found planets, what NASA's Exoplanet
// Archive credits to it, its record and launch, and what it did for this map's worlds (data/telescopes.js, from
// scripts/knowledge/export_telescopes.py; docs/plans/HUMAN_EXPLORATION.md). Not an easter egg: a reference page,
// also opened from a world's discovery credit. Kepler and Hubble keep their own easter eggs (47-kepler, 47f-hubble).
const TELESCOPES_QUERY = /^(the )?((discovery |space |planet hunting )?telescopes|tess|corot|cheops|k2|spitzer( space telescope)?|wise|neowise|gaia( satellite| telescope)?)$/i;
const TELESCOPE_ALIASES = [[/tess/i, 'tess'], [/corot/i, 'corot'], [/cheops/i, 'cheops'], [/^(the )?k2$/i, 'k2'],
  [/spitzer/i, 'spitzer'], [/wise/i, 'wise'], [/gaia/i, 'gaia']];
// The archive's facility names -> the page's keys, so a world's discovery credit can open its telescope.
const TELESCOPE_BY_FACILITY = {
  'Kepler': 'kepler', 'K2': 'k2', 'Transiting Exoplanet Survey Satellite (TESS)': 'tess', 'CoRoT': 'corot',
  'European Space Agency (ESA) Gaia Satellite': 'gaia', 'Hubble Space Telescope': 'hubble',
  'Spitzer Space Telescope': 'spitzer', 'CHaracterising ExOPlanets Satellite (CHEOPS)': 'cheops',
  'James Webb Space Telescope (JWST)': 'jwst', 'Wide-field Infrared Survey Explorer (WISE) Satellite Mission': 'wise',
};
const telescopeFocus = q => TELESCOPE_ALIASES.find(([re]) => re.test(q))?.[1] ?? null;

let telescopesLoad = null;
function loadTelescopes() {
  if (!telescopesLoad) {
    telescopesLoad = loadScript('data/telescopes.js').then(() => window.STARMAP_TELESCOPES);
    telescopesLoad.catch(() => { telescopesLoad = null; });
  }
  return telescopesLoad;
}

// Its launch: NASA's NSSDCA record where the catalogue has one; otherwise GCAT, said plainly to be unchecked.
function telescopeLaunch(t, data) {
  const r = t.record;
  if (r) {
    const bits = [r.launched && `launched <b>${esc(r.launched)}</b>`, r.vehicle && `on a ${esc(r.vehicle)}`,
      r.mass && `weighing ${esc(r.mass)}`].filter(Boolean).join(' ');
    return `<li>${bits ? bits.charAt(0).toUpperCase() + bits.slice(1) : 'Launch details'} (NASA NSSDCA record
      <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.id)}</a>).</li>`;
  }
  return t.gcat ? `<li>Launched <b>${esc(t.gcat.launched)}</b> (${esc(data.credit_gcat)}; an independent catalogue,
    not yet checked by a person).</li>` : '';
}

function telescopeMap(t, data) {
  const m = t.map, items = [];
  if (m.found) {
    const first = m.first_found.map(([n, month]) =>
      `<button type="button" class="linkish" data-world="${esc(n)}">${esc(n)}</button> (${esc(month)})`).join(', ');
    items.push(`<li>NASA credits it with <b>${esc(fmt(m.found))}</b> of this map's worlds. The first it announced:
      ${first}.</li>`);
  } else {
    items.push(`<li>None of this map's worlds: every star here is in the patch of sky Kepler watched, and NASA credits
      their planets to Kepler or to telescopes on the ground.</li>`);
  }
  if (m.observed) {
    const what = { kepler: 'its pipeline searched the light of', tess: 'it observed', gaia: 'it measured the stars of' }[t.key];
    items.push(`<li>${what.charAt(0).toUpperCase() + what.slice(1)} <b>${esc(fmt(m.observed))}</b> of the map's
      worlds (each world's OBSERVED BY list in its research dossier).</li>`);
  }
  return items.join('');
}

function telescopeCard(t, data, open) {
  const a = t.archive;
  const methods = a.methods.map(([how, n]) => `${esc(String(how).toLowerCase())} (${esc(fmt(n))})`).join(', ');
  const years = a.first === a.last ? `in ${esc(a.first)}` : `from ${esc(a.first)} to ${esc(a.last)}`;
  return `<details class="kb-world"${open ? ' open' : ''} id="telescope-${esc(t.key)}">
    <summary>${esc(t.name)} · ${esc(fmt(a.planets))} ${a.planets === 1 ? 'planet' : 'planets'}</summary>
    <ul class="facts">
      <li>Built and run by <b>${esc(t.who)}</b>. <a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">Its mission page</a>.</li>
      ${telescopeLaunch(t, data)}
      <li><b>${esc(fmt(a.planets))}</b> confirmed ${a.planets === 1 ? 'planet' : 'planets'} in NASA's archive, announced
        ${years}; found by ${methods}.</li>
    </ul>
    <p><b>FOR THIS MAP.</b></p><ul class="facts">${telescopeMap(t, data)}</ul>
  </details>`;
}

function showTelescopes(updateHash = true, query = '') {
  selected = null;
  const token = ++selectToken, focus = telescopeFocus(query) || (TELESCOPE_BY_FACILITY[query] ?? null);
  title.textContent = 'DISCOVERY TELESCOPES';
  info.innerHTML = '<p class="status">Loading…</p>';
  // Its own hash only where the name is this page's (#TESS); Kepler, Hubble and JWST have their own pages.
  if (updateHash) history.replaceState(null, '', focus && telescopeFocus(focus) ? `#${focus.toUpperCase()}` : '#Telescopes');
  loadTelescopes().then(data => {
    if (token !== selectToken) return;
    const all = data.telescopes, total = all.reduce((n, t) => n + t.archive.planets, 0);
    const firstOpen = focus || all[0].key;
    info.innerHTML = `
      <p class="big">★ THE PLANET HUNTERS ★</p>
      <p>Telescopes in space have found <b>${esc(fmt(total))}</b> of the planets in NASA's Exoplanet Archive. Most were
         found the way the drawing shows: a planet crosses its star, and the star dims a little, again and again.
         Open a telescope to see what it found, how it got to space, and what it did for the worlds on this map.</p>
      ${all.map(t => telescopeCard(t, data, t.key === firstOpen)).join('')}
      <p class="note">Planet counts: NASA Exoplanet Archive (confirmed planets discovered from space), read
        ${esc(data.retrieved)}. Launches: NASA NSSDCA, or GCAT where NASA's catalogue has no record. This map's
        discovery credit: NASA's archive, read ${esc(data.history_retrieved || '')}. Kepler's own story: search KEPLER;
        Hubble's: search HUBBLE.</p>`;
    info.querySelectorAll('[data-world]').forEach(b => b.addEventListener('click', () => lookup(b.dataset.world)));
    if (focus) info.querySelector(`#telescope-${focus}`)?.scrollIntoView({ block: 'nearest' });
  }, () => { if (token === selectToken) info.innerHTML = '<p>The telescopes could not be loaded; check your connection.</p>'; });
  setScene({ custom: seconds => drawTransitScene(seconds) });
}

// A planet crossing its star, and the dip it makes in the star's light below: how most of these planets were found.
function drawTransitScene(seconds) {
  const t = REDUCED_MOTION ? 2.5 : seconds;
  sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
  for (let k = 0; k < 60; k++) {
    sctx.fillStyle = k % 7 ? '#1e2550' : '#4a5590';
    sctx.fillRect(Math.floor(hash(`ts${k}`) * SW), Math.floor(hash(`tt${k}`) * SH), 1, 1);
  }
  const cx = Math.round(SW / 2), cy = 52, R = 22, period = 6;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y);
    if (d > R) continue;
    sctx.fillStyle = d > R - 3 ? '#e8a040' : d > R - 9 ? '#ffc861' : '#ffe9a8';
    sctx.fillRect(cx + x, cy + y, 1, 1);
  }
  const phase = (t % period) / period;                 // 0..1: the planet's path across the drawing
  const px = Math.round(cx - 60 + phase * 120), py = cy + 4;
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.2) {
    sctx.fillStyle = '#10142c'; sctx.fillRect(px + x, py + y, 1, 1);
  }
  const base = SH - STRIP - 26, depth = 6;
  let prev = null;
  for (let x = 10; x < SW - 10; x++) {                 // the light curve so far, drawn as the planet moves
    const f = (x - 10) / (SW - 20);
    if (f > phase) break;
    const ppx = cx - 60 + f * 120, cover = Math.abs(ppx - cx) < R - 2 ? 1 : Math.abs(ppx - cx) < R + 3 ? 0.5 : 0;
    const y = Math.round(base + cover * depth);
    sctx.fillStyle = cover ? '#ffd34d' : '#9aa6d6';
    const top = prev == null ? y : Math.min(y, prev), bottom = prev == null ? y : Math.max(y, prev);
    sctx.fillRect(x, top, 1, bottom - top + 1);
    prev = y;
  }
  pixelText(sctx, 'A TRANSIT', Math.round((SW - textWidth('A TRANSIT')) / 2), 10, '#e8ecff');
  pixelText(sctx, 'THE STAR DIMS', 10, base - 12, '#9aa6d6');
}
