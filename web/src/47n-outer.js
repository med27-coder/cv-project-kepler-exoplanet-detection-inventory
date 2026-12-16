// ---------------------------------------------------------------- the outer Solar System (SSR-5)
// "kuiper belt", "scattered disk", "detached objects", "outer solar system": the three regions beyond Neptune, each
// in NASA's own words (data/solar.js, scripts/knowledge/build_solar_system.py checks every line against NASA's page),
// and two finds still being checked, each labelled TENTATIVE or CANDIDATE and quoted from its study's abstract with the
// study's dates. Opening all three regions earns EDGE OF THE SUN. Not an easter egg: a reference page. Eris, a
// dwarf-planet egg, stays ??? here until the explorer finds it.
const OUTER_QUERY = /^(the )?(outer solar system|(edgeworth )?kuiper belt|scattered dis[ck]|detached (kuiper belt )?objects?|trans neptunian (objects?|region)|tnos?|sedna|2017 ?of201|second kuiper belt)$/i;
const OUTER_ORDER = ['Kuiper Belt', 'scattered disk', 'detached objects'];
const outerSeen = new Set();   // the regions opened this visit: all three earn EDGE OF THE SUN
let outerRegion = 'Kuiper Belt';

// Which region a search names ('' for the page as a whole).
function outerRegionFor(q) {
  const s = q.toLowerCase();
  return /scattered/.test(s) ? 'scattered disk' : /detached|sedna/.test(s) ? 'detached objects' : 'Kuiper Belt';
}

// A dwarf-planet egg's name stays hidden in NASA's lines until it is found.
const outerHide = text => (progress.eggs.eris ? text : String(text).replace(/\bEris\b/g, '???'));

function outerLines(solar, region) {
  return solar.outer.regions[region].map(([h, text, from]) => `<li><b>${esc(h)}</b>: "${esc(outerHide(text))}"
    <a href="${esc(solar.sources[from][1])}" target="_blank" rel="noopener noreferrer" aria-label="${esc(solar.sources[from][0])}">NASA</a></li>`).join('');
}

function openOuterRegion(solar, region) {
  outerRegion = region;
  outerSeen.add(region);
  info.querySelectorAll('[data-outer]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.outer === region)));
  const slot = info.querySelector('.outer-region');
  if (slot) slot.innerHTML = `<h3 class="facts-title">${esc(region.toUpperCase())}</h3><ul class="facts">${outerLines(solar, region)}</ul>`;
  if (OUTER_ORDER.every(r => outerSeen.has(r))) achieve('edge-of-the-sun');
}

function showOuter(updateHash = true, query = '') {
  selected = null;
  const token = ++selectToken;
  title.textContent = 'OUTER SOLAR SYSTEM';
  info.innerHTML = '<p class="status">Loading…</p>';
  if (updateHash) history.replaceState(null, '', '#Outer-Solar-System');
  loadProfileMoons().then(() => {
    if (token !== selectToken) return;
    const solar = window.STARMAP_SOLAR, out = solar.outer;
    const study = t => `<li><b>${esc(t.name)}</b> <span class="badge">${esc(t.status)}</span>
      <ul class="facts">${t.lines.map(l => `<li>"${esc(l)}"</li>`).join('')}</ul>
      <span class="dim">From the study's own summary: <a href="${esc(solar.sources[t.source][1])}" target="_blank"
        rel="noopener noreferrer">${esc(solar.sources[t.source][0])}</a>, ${esc(t.dates)}.</span></li>`;
    info.innerHTML = `
      <p class="big">★ BEYOND NEPTUNE ★</p>
      <p>Past Neptune, the Sun's family thins out into three regions of icy worlds. Pick one to read what NASA says
        about it; open all three to earn a reward.</p>
      <p class="outer-tabs">${OUTER_ORDER.map(r => `<button type="button" class="linkish" data-outer="${esc(r)}"
        aria-pressed="false">${esc(r.toUpperCase())}</button>`).join(' ')}</p>
      <div class="outer-region" role="region" aria-live="polite" aria-label="The chosen region"></div>
      <h3 class="facts-title">STILL BEING CHECKED</h3>
      <p>Two recent finds that are not settled yet. TENTATIVE: a result its own authors say needs confirming.
        CANDIDATE: a world that may be a dwarf planet, not yet confirmed as one.</p>
      <ul class="facts outer-tentative">${out.tentative.map(study).join('')}</ul>
      <p class="note">NASA's lines are quoted word for word from its page and the studies' from their abstracts, each
        checked against the page when the map's data was built (${esc(solar.built)}). The map draws the regions on a
        scale that shrinks with distance.</p>`;
    info.querySelectorAll('[data-outer]').forEach(b => b.addEventListener('click', () => openOuterRegion(solar, b.dataset.outer)));
    openOuterRegion(solar, query ? outerRegionFor(query) : 'Kuiper Belt');
  }, () => { if (token === selectToken) info.innerHTML = '<p>The outer Solar System could not be loaded; check your connection.</p>'; });
  setScene({ custom: seconds => drawOuterScene(seconds),
    label: 'The outer Solar System from the Sun outward, on a scale that squeezes greater distances: Neptune, the Kuiper Belt, the scattered disk, Sedna\'s path, and dashed, the two finds still being checked.' });
}

// The Sun at the left and distance outward on a scale that shrinks with distance (log AU), so 30 AU and 1,000 AU
// both fit: Neptune's orbit, the main belt (30 to 50 AU, NASA), the scattered disk (to nearly 1,000 AU, NASA), Sedna's
// path (76 to about 1,200 AU, NASA), and the two finds still being checked drawn dashed: the possible second belt
// (beyond about 70 AU) and 2017 OF201 (45 AU to about 1,600 AU: perihelion 45 and semi-major axis 830 AU).
function drawOuterScene(seconds) {
  const h = SH - STRIP, cy = Math.round(h / 2), x0 = 22, x1 = SW - 6, lo = Math.log10(20), hi = Math.log10(2000);
  const ax = au => Math.round(x0 + (Math.log10(au) - lo) / (hi - lo) * (x1 - x0));   // 20 AU to 2,000 AU
  sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
  disc(sctx, 8, cy, 5, '#ffd34d');
  sctx.fillStyle = '#3a3520'; for (let x = 15; x < ax(30); x += 3) sctx.fillRect(x, cy, 1, 1);   // the planets, squeezed
  const chosen = outerRegion;
  const band = (a, b, colour, n, spread, key) => {
    for (let k = 0; k < n; k++) {
      const au = a * (b / a) ** hash(`${key}a${k}`);
      const y = cy + Math.round((hash(`${key}y${k}`) - 0.5) * 2 * spread);
      sctx.fillStyle = colour; sctx.fillRect(ax(au), y, 1, 1);
    }
  };
  band(30, 50, chosen === 'Kuiper Belt' ? '#8fb4e0' : '#56708f', 160, 8, 'kb');
  band(50, 1000, chosen === 'scattered disk' ? '#c0a8e8' : '#5e4f80', 150, 24, 'sd');
  sctx.fillStyle = '#4a70e0'; sctx.fillRect(ax(30), cy - 26, 1, 53);   // Neptune's orbit, seen edge on
  disc(sctx, ax(30), cy - 26, 2, '#4a70e0');
  const path = (a, b, y, colour, dashed) => {
    sctx.fillStyle = colour;
    for (let x = ax(a); x <= ax(b); x++) if (!dashed || (x >> 2) % 2 === 0) sctx.fillRect(x, y, 1, 1);
  };
  const blink = REDUCED_MOTION || Math.floor(seconds * 2) % 2 === 0;
  path(70, 100, cy - 42, blink ? '#9ad6a0' : '#4f7a54', true);   // the possible second belt (tentative)
  path(76, 1200, cy + 33, chosen === 'detached objects' ? '#ff9a6b' : '#7a4a3a', false);   // Sedna
  path(45, 1615, cy + 47, '#e0d080', true);                       // 2017 OF201 (candidate)
  const label = (text, x, y, colour) => pixelText(sctx, text, Math.max(1, Math.min(SW - textWidth(text) - 1, x)), y, colour);
  const on = r => (chosen === r ? '#ffd34d' : null);
  label('NEPTUNE', ax(30) - 14, cy - 36, '#8fa8ff');
  label('SECOND BELT?', ax(70), cy - 52, '#9ad6a0');
  label('SCATTERED DISK', ax(160), cy - 34, on('scattered disk') || '#c0a8e8');
  label('KUIPER BELT', ax(30) - 10, cy + 14, on('Kuiper Belt') || '#8fb4e0');
  label('SEDNA', ax(1200) - 20, cy + 36, on('detached objects') || '#ff9a6b');
  label('2017 OF201', SW - textWidth('2017 OF201') - 1, cy + 50, '#e0d080');
  label('30 AU', ax(30) - 9, cy + 28, '#5a6a9a');
  label('1000 AU', ax(1000) - 13, cy - 52, '#5a6a9a');
  sctx.fillStyle = '#5a6a9a'; sctx.fillRect(ax(1000), cy - 46, 1, 3);
  sctx.fillStyle = '#0b1024'; sctx.fillRect(0, SH - STRIP, SW, STRIP);
  const foot = `${chosen.toUpperCase()} - FARTHER OUT, MORE SQUEEZED`;   // the pixel font has no middle dot
  pixelText(sctx, foot, Math.round((SW - textWidth(foot)) / 2), SH - STRIP + 8, '#ffd34d');
}
