// ---------------------------------------------------------------- the legends (LS-001 to LS-003)
// docs/plans/ACHIEVEMENTS_V2.md sections 7 and 8. Kepler's own figures, drawn across the same sky the way real
// asterisms borrow stars from several constellations (the Summer Triangle takes three): each star of a legend is an
// achievement that also holds its place in a real chapter (49i-night-sky.js). A legend's lines appear once
// LEGEND_REVEAL of its stars are lit; the Explorer, the final legend, only with TRUE STAR GAZER (the player is the
// star gazer). Never a secret achievement here (tests/test_web_data.py checks), so the legends spoil nothing.

const LEGEND_REVEAL = 3;
// [achievement id, x, y (0..1, the figure's box), brightness as a magnitude (lower is brighter), the star's part]
const LEGENDS = [
  { id: 'star-gazer', name: 'STAR GAZER', ink: '#9fd0ff', grow: 0,
    why: 'the guide, standing with a telescope raised skyward and a star chart at its side: curiosity, discovery and wonder',
    stars: [
      ['meet-star-gazer', 0.30, 0.14, 0.5, 'its head'], ['believer', 0.30, 0.30, 1.5, 'its shoulder'],
      ['census', 0.30, 0.58, 2, 'its waist'], ['first-light', 0.20, 0.92, 2.5, 'its left foot'],
      ['star-hopper', 0.42, 0.92, 2.5, 'its right foot'], ['eagle', 0.44, 0.32, 2.5, 'its elbow'],
      ['transit', 0.50, 0.17, 2, 'the hand on the telescope'], ['sky', 0.38, 0.22, 2, 'the eyepiece'],
      ['cosmic-zoom', 0.86, 0.02, 1, 'the end of the telescope'], ['first-rock', 0.18, 0.42, 2.5, 'the hand holding the chart'],
      ['cartographer', 0.08, 0.40, 2, 'the star chart'], ['goldilocks', 0.08, 0.62, 3, 'the foot of the chart'],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [2, 4], [1, 5], [5, 6], [7, 6], [6, 8], [1, 9], [9, 10], [10, 11]] },
  { id: 'colossus', name: 'COLOSSUS', ink: '#ffd9a0', grow: 1,
    why: 'the hunter of giants, striding forward, one hand closing on a giant world while the other holds one already caught: '
      + 'where Star Gazer studies every star, Colossus chases the biggest planets',
    stars: [
      ['meet-colossus', 0.56, 0.14, 0.5, 'its head'], ['seer', 0.38, 0.30, 1, 'its back shoulder'],
      ['cassandra', 0.62, 0.30, 1, 'its front shoulder'], ['patience', 0.42, 0.58, 1, 'its hips'],
      ['skeptic', 0.24, 0.74, 1.5, 'its back knee'], ['first-call', 0.10, 0.94, 2, 'its back foot'],
      ['contrarian', 0.60, 0.74, 1.5, 'its front knee'], ['coin', 0.66, 0.94, 2, 'its front foot'],
      ['double', 0.80, 0.20, 1.5, 'the reaching hand'], ['scale', 0.93, 0.08, -0.5, 'the giant world it reaches for'],
      ['lava', 0.22, 0.44, 1.5, 'the hand holding its catch'], ['prophet', 0.12, 0.36, 0, 'the giant world already caught'],
    ],
    lines: [[0, 2], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5], [3, 6], [6, 7], [2, 8], [1, 10], [10, 11]] },
  { id: 'explorer', name: 'THE EXPLORER', ink: '#ffe9a8', grow: 0, final: true,
    why: 'a person beneath the stars, looking up: you. Star Gazer helps, Colossus questions, NASA confirms; the explorer makes the journey',
    stars: [
      ['curious', 0.40, 0.46, 1.5, 'its head, looking up'], ['daily', 0.44, 0.56, 2, 'its shoulders'],
      ['streak', 0.46, 0.74, 2, 'its waist'], ['first-outfit', 0.38, 0.94, 2.5, 'its left foot'],
      ['visiting-hours', 0.54, 0.94, 2.5, 'its right foot'], ['tatooine', 0.56, 0.48, 2, 'its elbow'],
      ['double-sunset', 0.64, 0.36, 1.5, 'the hand pointing up'], ['comet-catcher', 0.34, 0.66, 2.5, 'its other hand'],
      ['star-gazer', 0.86, 0.06, -0.5, 'the star it looks upon'], ['mission-control', 0.10, 0.96, 3, 'the ground'],
      ['rock-hound', 0.88, 0.96, 3, 'the ground'],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [2, 4], [1, 5], [5, 6], [1, 7], [9, 3], [4, 10], [6, 8]] },
].map(l => ({ ...l, stars: l.stars.map(([hip, x, y, mag, part]) => ({ hip, x, y, mag, part })) }));

const legendShown = (leg, lit) => (leg.final ? Boolean(progress.ach['star-gazer']) : lit >= LEGEND_REVEAL);
const legendTitle = (leg, shown) => (shown || !leg.final ? leg.name : 'THE FINAL LEGEND');
function legendOf(id) {
  for (const leg of LEGENDS) { const star = leg.stars.find(s => s.hip === id); if (star) return { leg, star }; }
  return null;
}
function legendLit(leg) { return leg.stars.filter(s => progress.ach[s.hip]).length; }
function legendName(id) {   // for the CSV: the final legend keeps its name until it appears
  const l = legendOf(id);
  return l ? legendTitle(l.leg, legendShown(l.leg, legendLit(l.leg))).toLowerCase() : '';
}
function legendLine(id) {   // for the star's details
  const l = legendOf(id);
  if (!l) return '';
  const shown = legendShown(l.leg, legendLit(l.leg));
  return shown ? `IN THE LEGEND OF ${l.leg.name}: ${l.star.part}.` : l.leg.final ? 'PART OF THE FINAL LEGEND.' : `PART OF A LEGEND NOT YET SEEN (${l.leg.name}).`;
}
// Each legend's figure, from the concept art (pixel-art/concepts/local/draft_star_gazer_legend.png): a dark body in
// its own colour behind the lines, built from its stars so it moves with them. limbs: [star, star, width];
// heads and worlds: [star, radius]; boxes: [star, star] (a rectangle, e.g. the star chart). Widths are fractions
// of the figure's box. Shown only once the legend is revealed, so it spoils nothing.
const LEGEND_BODY = {
  'star-gazer': { tint: '#1d3770', heads: [[0, 0.065]],
    limbs: [[0, 1, 0.06], [1, 2, 0.13], [2, 3, 0.07], [2, 4, 0.07], [1, 5, 0.06], [5, 6, 0.055], [7, 8, 0.045],
      [1, 9, 0.055], [9, 10, 0.04]], boxes: [[10, 11]] },
  colossus: { tint: '#4e3816', heads: [[0, 0.07]], worlds: [[9, 0.08], [11, 0.065]], torso: [1, 2, 3],
    limbs: [[0, 2, 0.07], [1, 2, 0.1], [1, 3, 0.11], [2, 3, 0.11], [3, 4, 0.09], [4, 5, 0.07], [3, 6, 0.09],
      [6, 7, 0.07], [2, 8, 0.06], [1, 10, 0.06]] },
  explorer: { tint: '#403a1c', heads: [[0, 0.055]],
    limbs: [[0, 1, 0.05], [1, 2, 0.1], [2, 3, 0.065], [2, 4, 0.065], [1, 5, 0.045], [5, 6, 0.04], [1, 7, 0.045],
      [9, 10, 0.03]] },
};

function drawLegendBody(ctx, leg, at, box) {
  const body = LEGEND_BODY[leg.id];
  if (!body) return;
  const p = i => at(leg.stars[i]);
  ctx.save();
  ctx.globalAlpha = 1;   // opaque, so limbs that cross do not darken
  ctx.fillStyle = ctx.strokeStyle = body.tint;
  ctx.lineCap = 'round';
  for (const [i, j, w] of body.limbs) {
    ctx.lineWidth = Math.max(2, w * box);
    ctx.beginPath(); ctx.moveTo(...p(i)); ctx.lineTo(...p(j)); ctx.stroke();
  }
  if (body.torso) {   // a chest, not a triangle of lines
    ctx.beginPath(); body.torso.forEach((i, k) => (k ? ctx.lineTo(...p(i)) : ctx.moveTo(...p(i)))); ctx.fill();
  }
  for (const [i, r] of body.heads || []) { ctx.beginPath(); ctx.arc(...p(i), r * box, 0, 2 * Math.PI); ctx.fill(); }
  for (const [i, j] of body.boxes || []) {
    const [x1, y1] = p(i), [x2, y2] = p(j), w = 0.07 * box;
    ctx.fillRect(Math.min(x1, x2) - w / 2, Math.min(y1, y2), Math.abs(x2 - x1) + w, Math.abs(y2 - y1));
  }
  ctx.globalAlpha = 0.55;   // the giant worlds Colossus hunts: lighter, their own colour
  ctx.fillStyle = '#7a5a2a';
  for (const [i, r] of body.worlds || []) { ctx.beginPath(); ctx.arc(...p(i), r * box, 0, 2 * Math.PI); ctx.fill(); }
  ctx.restore();
}

let skyLegend = 'star-gazer';
function drawLegends(pane, reg, redraw) {
  const byId = new Map(reg.map(r => [r.a.id, r]));
  const views = LEGENDS.map(leg => {
    const rows = leg.stars.map(s => ({ ...byId.get(s.hip), lstar: s }));
    const lit = rows.filter(r => r.date).length;
    return { leg, rows, lit, shown: legendShown(leg, lit) };
  });
  const v = views.find(x => x.leg.id === skyLegend) || views[0];
  const caption = v.shown ? `${v.leg.name}: ${v.leg.why}.`
    : v.leg.final ? 'Its stars wait in the dark. It appears when the field is known: open every star system on the map.'
      : `A figure not yet seen. Light ${LEGEND_REVEAL - v.lit} more of its stars to reveal it.`;
  pane.innerHTML = `
    <p class="note">The legends are Kepler's own figures, drawn across the same sky. Each of their stars is an achievement that also shines in a real chapter. Light ${LEGEND_REVEAL} of a legend's stars and its figure appears.</p>
    <div class="sky-stage">
      <canvas id="sky-canvas" width="${SKY_W}" height="${SKY_H}" role="img"
        aria-label="${esc(v.shown ? `The legend of ${v.leg.name}` : `${legendTitle(v.leg, false)}, not yet revealed`)}"></canvas>
      <div class="sky-stars"></div>
    </div>
    <p class="sky-caption">${esc(caption)}</p>
    <div class="sky-chapters">
      ${views.map(x => `<button type="button" class="ghost" data-legend="${esc(x.leg.id)}"${x === v ? ' aria-pressed="true"' : ''}>
        <span>${esc(legendTitle(x.leg, x.shown))}</span><small>${x.lit} / ${x.rows.length} STARS${x.shown ? '' : ' · NOT YET SEEN'}</small></button>`).join('')}
    </div>`;
  drawChapter(pane.querySelector('#sky-canvas'), pane.querySelector('.sky-stars'), v.leg, v.rows,
              { starOf: r => r.lstar, lines: v.shown, ink: v.leg.ink, grow: v.leg.grow, label: r => r.lstar.part,
                body: (ctx, at, box) => drawLegendBody(ctx, v.leg, at, box) });
  pane.querySelectorAll('[data-legend]').forEach(b => b.addEventListener('click', () => {
    skyLegend = b.dataset.legend;
    redraw();
    focusFirstStar('legend', skyLegend);
  }));
}
