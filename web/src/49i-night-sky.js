// ---------------------------------------------------------------- the night sky (AS-001 to AS-005)
// docs/plans/ACHIEVEMENTS_V2.md sections 7 and 10. Every achievement is a star in a real constellation: each group
// (a chapter) is an IAU figure from d3-celestial (data/sky.js, scripts/starmap/make_constellations.py), its
// brightest stars held by its hardest achievements. Earned stars shine, the rest wait dim; spare stars wait for later
// waves. A secret one shows only once found (until then its star looks like any other), so nothing is spoiled.
// The whole-sky view places every chapter where it really is; a chapter opens big, each star a button (arrow keys
// move between them) that opens its details in a dialog. EXPORT CSV saves the list, made in the browser.

let skyLoad = null;
const loadSky = () => (skyLoad ||= loadScript('data/sky.js').then(() => window.STARMAP_SKY));
let skyChapter = '';   // the chapter on show, '' = the whole sky
const SKY_W = 320, SKY_H = 180;
const skyDialog = document.getElementById('star-detail');
let skyReturn = null;   // the star button to give focus back to when the dialog closes

// A star kept for one achievement whatever its tier (docs/plans/ACHIEVEMENTS_V2.md 11.1): FIRST LIGHT, nearly
// everyone's first, holds Polaris, the North Star, so a journey starts with the star explorers steer by.
const PINNED_STARS = {
  'first-light': { hip: 11767, note: 'THE NORTH STAR: the star explorers steer by. Find it in the real sky by following '
    + "the Big Dipper's pointer stars, Dubhe and Merak." },
};

// AS-001: the registry, one record per achievement, joining its rule (48-gallery.js), its metadata
// (48e-achievement-meta.js) and its place in the sky.
function achievementRegistry(sky) {
  const order = (x, y) => TIER_RANK[y.tier] - TIER_RANK[x.tier] || ACHIEVEMENTS.indexOf(x) - ACHIEVEMENTS.indexOf(y);
  const out = [];
  for (const [chapter, fig] of Object.entries(sky.figures)) {
    const mine = ACHIEVEMENTS.filter(a => a.g === chapter).sort(order);
    const pinned = new Map(mine.filter(a => PINNED_STARS[a.id]).map(a => [a.id, fig.stars.find(s => s.hip === PINNED_STARS[a.id].hip)]));
    const own = fig.stars.filter(s => !s.shared && ![...pinned.values()].includes(s));
    let i = 0;
    for (const a of mine) out.push({ a, chapter, fig, star: pinned.get(a.id) || own[i++] || null });
  }
  for (const a of ACHIEVEMENTS) if (!sky.figures[a.g]) out.push({ a, chapter: a.g, fig: null, star: null });   // the final mission: the whole sky
  return out.map(r => ({ ...r, date: progress.ach[r.a.id] || '', open: !r.a.secret || Boolean(progress.ach[r.a.id]) }));
}
const starLabel = s => (s.name ? `${s.name}${s.desig ? ` (${s.desig})` : ''}` : s.desig || 'a faint star');

// AS-003: the screen
function renderNightSky() {
  const pane = document.getElementById('pane-sky');
  pane.innerHTML = '<p class="status">Loading the sky…</p>';
  loadSky().then(sky => drawNightSky(pane, sky), () => { pane.innerHTML = '<p class="status">The sky could not load (offline?).</p>'; });
}

let skyMode = 'real';   // 'real': the chapters in their real constellations; 'legends': Kepler's own figures (49k)
function drawNightSky(pane, sky) {
  const reg = achievementRegistry(sky), lit = reg.filter(r => r.date).length;
  pane.innerHTML = `
    <div class="sky-head">
      <div><h3 class="profile-h">MY NIGHT SKY</h3>
        <p class="sky-count"><b>${lit} / ${ACHIEVEMENTS.length}</b> STARS LIT</p></div>
      <button type="button" class="ghost" id="sky-csv">EXPORT CSV</button>
    </div>
    <div class="sky-modes" role="group" aria-label="Which sky">
      <button type="button" class="ghost" data-mode="real" aria-pressed="${skyMode === 'real'}">REAL SKY</button>
      <button type="button" class="ghost" data-mode="legends" aria-pressed="${skyMode === 'legends'}">LEGENDS</button>
    </div>
    <div class="sky-body"></div>
    <p class="sky-credit note">${esc(sky.credit)}.</p>`;
  const body = pane.querySelector('.sky-body'), redraw = () => drawNightSky(pane, sky);
  if (skyMode === 'legends') drawLegends(body, reg, redraw);
  else drawRealSky(body, sky, reg, redraw);
  pane.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    skyMode = b.dataset.mode;
    redraw();
    pane.querySelector(`[data-mode="${skyMode}"]`).focus();
  }));
  pane.querySelector('#sky-csv').addEventListener('click', () => exportSkyCsv(reg));
}

function drawRealSky(pane, sky, reg, redraw) {
  const chapters = Object.entries(sky.figures).map(([name, fig]) => {
    const rows = reg.filter(r => r.chapter === name);
    return { name, fig, earned: rows.filter(r => r.date).length, open: rows.filter(r => r.open).length, hidden: rows.filter(r => !r.open).length };
  });
  const fig = skyChapter ? sky.figures[skyChapter] : null;
  pane.innerHTML = `
    <p class="note">Every achievement is a star in a real constellation, at its real place in the sky. Earn it and it lights up; light a whole figure and its lines appear.</p>
    <div class="sky-stage">
      <canvas id="sky-canvas" width="${SKY_W}" height="${SKY_H}" role="img"
        aria-label="${esc(fig ? `${fig.name}, the ${skyChapter} chapter` : 'The whole sky, with every chapter at its real place')}"></canvas>
      <div class="sky-stars"></div>
    </div>
    <p class="sky-caption">${fig ? `${esc(fig.name)}: ${esc(fig.why)}.` : 'The whole sky. Pick a chapter to see its stars.'}</p>
    <div class="sky-chapters">
      <button type="button" class="ghost" data-chapter=""${skyChapter ? '' : ' aria-pressed="true"'}>THE WHOLE SKY</button>
      ${chapters.map(c => `<button type="button" class="ghost" data-chapter="${esc(c.name)}"${c.name === skyChapter ? ' aria-pressed="true"' : ''}>
        <span>${esc(c.name)}</span><small>${esc(c.fig.name.toUpperCase())} · ${c.earned} / ${c.open}${c.hidden ? ' + ?' : ''}</small></button>`).join('')}
    </div>`;
  const canvas = pane.querySelector('#sky-canvas');
  if (fig) drawChapter(canvas, pane.querySelector('.sky-stars'), fig, reg.filter(r => r.chapter === skyChapter));
  else drawWholeSky(canvas, sky, reg);
  pane.querySelectorAll('[data-chapter]').forEach(b => b.addEventListener('click', () => {
    skyChapter = b.dataset.chapter;
    redraw();
    focusFirstStar('chapter', skyChapter);
  }));
}
function focusFirstStar(kind, value) {   // after a redraw: the brightest star, or else the button just pressed
  const pane = document.getElementById('pane-sky');
  const first = pane.querySelector('.sky-stars button[tabindex="0"]');
  (first || pane.querySelector(`[data-${kind}="${CSS.escape(value)}"]`))?.focus();
}

const skyInk = { lit: '#fff1b0', glow: '#e89a1c', dim: '#5d6878', spare: '#2e3650', line: '#ffc93c', faint: '#232b44', bg: '#070b1a' };
const magSize = mag => (mag < 1.5 ? 2 : mag < 3 ? 1.5 : 1);

function drawWholeSky(canvas, sky, reg) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = skyInk.bg; ctx.fillRect(0, 0, SKY_W, SKY_H);
  // the Hammer projection (an oval, as on whole-sky charts: no stretching at the poles), east to the left
  const R = Math.PI / 180, SQ2 = Math.SQRT2;
  const px = (ra, dec) => {
    const l = -ra * R, f = dec * R, z = Math.sqrt(1 + Math.cos(f) * Math.cos(l / 2));
    return [SKY_W / 2 + ((2 * SQ2 * Math.cos(f) * Math.sin(l / 2)) / z / (2 * SQ2)) * (SKY_W / 2 - 4),
            SKY_H / 2 - ((SQ2 * Math.sin(f)) / z / SQ2) * (SKY_H / 2 - 4)];
  };
  ctx.strokeStyle = skyInk.faint;
  ctx.beginPath(); ctx.ellipse(SKY_W / 2, SKY_H / 2, SKY_W / 2 - 3, SKY_H / 2 - 3, 0, 0, 2 * Math.PI); ctx.stroke();
  for (const [ra, dec, mag] of sky.background) {
    const [x, y] = px(ra, dec), v = Math.round(60 + 140 * Math.max(0, (4.5 - mag) / 5.5));
    ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 30)})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  for (const [name, fig] of Object.entries(sky.figures)) {
    const rows = reg.filter(r => r.chapter === name), on = new Set(rows.filter(r => r.date && r.star).map(r => r.star.hip));
    const complete = rows.every(r => r.date);
    for (const [i, j] of fig.lines) {
      const a = fig.stars[i], b = fig.stars[j];
      if (Math.abs(a.ra - b.ra) > 180) continue;   // a figure across the chart's edge: skip that segment
      const lit = complete || (on.has(a.hip) && on.has(b.hip));
      ctx.strokeStyle = lit ? skyInk.line : skyInk.faint;
      ctx.beginPath(); ctx.moveTo(...px(a.ra, a.dec)); ctx.lineTo(...px(b.ra, b.dec)); ctx.stroke();
    }
    for (const s of fig.stars) {
      const [x, y] = px(s.ra, s.dec), r = magSize(s.mag);
      ctx.fillStyle = on.has(s.hip) ? skyInk.lit : skyInk.dim;
      ctx.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), Math.ceil(r), Math.ceil(r));
    }
  }
}

// A chapter's figure, or a legend's (49k): opt.starOf picks the star a row holds in this figure, opt.lines false
// hides the lines (a legend not yet revealed), opt.ink and opt.grow colour and size its lit stars, opt.label names
// the star for screen readers.
function drawChapter(canvas, layer, fig, rows, opt = {}) {
  const { starOf = r => r.star, lines = true, ink = skyInk.lit, grow = 0, label = r => starLabel(r.star) } = opt;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = skyInk.bg; ctx.fillRect(0, 0, SKY_W, SKY_H);
  const box = Math.min(SKY_W, SKY_H) - 36, ox = (SKY_W - box) / 2, oy = (SKY_H - box) / 2;
  const at = s => [ox + s.x * box, oy + s.y * box];
  if (lines && opt.body) opt.body(ctx, at, box);   // a legend's figure, behind its lines (49k-legends.js)
  const byHip = new Map(rows.filter(starOf).map(r => [starOf(r).hip, r]));
  const complete = rows.every(r => r.date);
  const isLit = s => complete || Boolean(byHip.get(s.hip)?.date);
  for (const [i, j] of lines ? fig.lines : []) {
    const a = fig.stars[i], b = fig.stars[j];
    ctx.strokeStyle = isLit(a) && isLit(b) ? skyInk.line : skyInk.faint;
    ctx.lineWidth = complete ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(...at(a)); ctx.lineTo(...at(b)); ctx.stroke();
  }
  for (const s of fig.stars) {
    const [x, y] = at(s), row = byHip.get(s.hip), r = magSize(s.mag) + 1 + (row?.date ? grow : 0);
    const shown = row && row.open;   // an unfound secret looks like any spare star
    if (shown && row.date) { ctx.fillStyle = skyInk.glow; ctx.fillRect(Math.round(x - r), Math.round(y - r), r * 2, r * 2); }
    ctx.fillStyle = shown ? (row.date ? ink : skyInk.dim) : skyInk.spare;
    ctx.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), Math.ceil(r), Math.ceil(r));
  }
  // AS-004: one button per star that holds a visible achievement
  const stars = rows.filter(r => r.open && starOf(r));
  layer.innerHTML = stars.map((r, k) => `<button type="button" class="sky-star${r.date ? ' lit' : ''}" data-ach="${esc(r.a.id)}"
      tabindex="${k === 0 ? 0 : -1}" aria-label="${esc(`${r.a.title}. ${label(r)}. ${r.date ? `Earned ${niceDate(r.date)}` : 'Not yet earned'}. Press Enter for details.`)}"></button>`).join('');
  const buttons = [...layer.querySelectorAll('button')];
  buttons.forEach((b, k) => {
    const [x, y] = at(starOf(stars[k]));
    b.style.left = `${(100 * x) / SKY_W}%`;
    b.style.top = `${(100 * y) / SKY_H}%`;
    b.addEventListener('click', () => showStarDetail(stars[k], b));
    b.addEventListener('keydown', e => moveBetweenStars(e, buttons, k, stars.map(r => at(starOf(r)))));
  });
}

// Arrow keys go to the nearest star in that direction (a roving tab stop: Tab leaves the sky).
function moveBetweenStars(e, buttons, k, pos) {
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
  if (!dir) return;
  e.preventDefault();
  const [x0, y0] = pos[k];
  let best = -1, bestScore = Infinity;
  pos.forEach(([x, y], i) => {
    const dx = x - x0, dy = y - y0, along = dx * dir[0] + dy * dir[1];
    if (i === k || along <= 0) return;
    const score = along + 2 * Math.abs(dx * dir[1] - dy * dir[0]);
    if (score < bestScore) { best = i; bestScore = score; }
  });
  if (best < 0) return;
  buttons[k].tabIndex = -1;
  buttons[best].tabIndex = 0;
  buttons[best].focus();
}

// AS-004: the star's details, in a dialog that hands focus back to the star when it closes (Escape closes it).
function showStarDetail(r, from) {
  const a = r.a, m = ACH_META.get(a.id), p = achProgress(a);
  const names = ids => ids.map(id => ACH.get(id)).filter(x => x && !x.secret).map(x => esc(x.title)).join(', ');
  skyDialog.innerHTML = `
    <div class="dialog-head"><h2 id="star-detail-title">${esc(a.title)}</h2>
      <button type="button" class="ghost" id="star-detail-close" aria-label="Close">✕</button></div>
    <p class="star-where">${esc(r.chapter)} · ${esc(r.fig ? `${r.fig.name} · ${starLabel(r.star)}` : 'the whole sky')} · ${esc(TIERS[a.tier].name)}</p>
    ${PINNED_STARS[a.id] && r.star?.hip === PINNED_STARS[a.id].hip ? `<p class="star-legend">${esc(PINNED_STARS[a.id].note)}</p>` : ''}
    ${legendLine(a.id) ? `<p class="star-legend">${esc(legendLine(a.id))}</p>` : ''}
    <p class="star-status ${r.date ? 'lit' : ''}">${r.date ? `EARNED ${esc(niceDate(r.date))}` : 'NOT YET EARNED'}</p>
    <p id="star-detail-how">${esc(a.how)}</p>
    ${p && !r.date ? `<p class="star-progress">PROGRESS · ${p[0]} / ${p[1]}</p>` : ''}
    ${m && m.next.length && names(m.next) ? `<p class="note">NEXT STAR: ${names(m.next)}</p>` : ''}
    ${m && m.related.length && names(m.related) ? `<p class="note">RELATED: ${names(m.related)}</p>` : ''}
    ${m && m.worlds.length ? `<p class="note">WORLDS: ${m.worlds.map(esc).join(', ')}</p>` : ''}`;
  skyDialog.querySelector('#star-detail-close').addEventListener('click', () => skyDialog.close());
  skyReturn = from;
  skyDialog.showModal();
  skyDialog.querySelector('#star-detail-close').focus();
}
skyDialog.addEventListener('close', () => { skyReturn?.focus(); skyReturn = null; });

// AS-005: the achievements as CSV (unfound secrets are left out, so the file spoils nothing).
const csvCell = v => {
  const s = String(v ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;   // never a spreadsheet formula
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
function skyCsv(reg) {
  const head = ['id', 'title', 'chapter', 'constellation', 'star', 'tier', 'status', 'earned_on', 'progress', 'required', 'legend'];
  const rows = reg.filter(r => r.open).map(r => {
    const p = achProgress(r.a);
    return [r.a.id, r.a.title, r.chapter, r.fig ? r.fig.name : 'the whole sky', r.star ? starLabel(r.star) : '',
            TIERS[r.a.tier].name.toLowerCase(), r.date ? 'earned' : 'not yet', r.date, p ? p[0] : '', p ? p[1] : '',
            legendName(r.a.id)];
  });
  return [head, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function exportSkyCsv(reg) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([skyCsv(reg)], { type: 'text/csv' }));
  a.download = `kepler-night-sky-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
