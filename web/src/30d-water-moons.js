// ---------------------------------------------------------------- water worlds and candidate moons (WORLDS_MOONS 1-2)
// docs/plans/WORLDS_MOONS_AND_SCREENS.md sections 1 and 2, the labels answered 18 Oct 2026. A planet is called a
// water world only where a study says so, never from its density alone (water and a thin gas envelope look the same
// in density), and each label names its source. Two exomoon candidates orbit planets on this map; both are debated,
// so they are drawn as faint dashed moons and always called candidates, with the paper that disputes them.
const WORLD_STUDIES = {
  piaulet: ['Piaulet et al. 2023, Nature Astronomy', 'https://doi.org/10.1038/s41550-022-01835-4'],
  kaltenegger: ['Kaltenegger, Sasselov and Rugheimer 2013, The Astrophysical Journal Letters', 'https://doi.org/10.1088/2041-8205/775/2/L47'],
  nasa22: ["NASA's exoplanet catalog: Kepler-22 b", 'https://science.nasa.gov/exoplanet-catalog/kepler-22b/'],
  teachey: ['Teachey and Kipping 2018, Science Advances', 'https://doi.org/10.1126/sciadv.aav1784'],
  kipping: ['Kipping et al. 2022, Nature Astronomy', 'https://doi.org/10.1038/s41550-021-01539-1'],
  heller: ['Heller and Hippke 2024, Nature Astronomy (disputes both moons)', 'https://doi.org/10.1038/s41550-023-02148-w'],
};
const LIKELY_WATER = {
  label: 'likely water world', badge: 'WATER',
  text: 'Too light for rock alone at its measured mass and size: a study finds a large share of it is water and other volatiles, more like the icy moons than like Earth. The water is inferred, not seen.',
  refs: ['piaulet'],
};
const WATER_WORLDS = {
  'Kepler-138 c': LIKELY_WATER,
  'Kepler-138 d': LIKELY_WATER,
  'Kepler-62 e': { label: 'possible ocean world (models)', badge: 'OCEAN?',
    text: 'Too small for its mass to be measured; models find it could be a water world covered by a global ocean, with no land. A possibility, not a measurement.',
    refs: ['kaltenegger'] },
  'Kepler-62 f': { label: 'possible ocean world (models)', badge: 'OCEAN?',
    text: 'Too small for its mass to be measured; models find it could be a water world covered by a global ocean, warm enough for liquid water only with plenty of carbon dioxide. A possibility, not a measurement.',
    refs: ['kaltenegger'] },
  'Kepler-22 b': { label: 'possible ocean world', badge: 'OCEAN?',
    text: "NASA calls it a possible ocean world in the habitable zone. Its mass is not measured (only an upper limit), so what it is made of is unknown.",
    refs: ['nasa22'] },
};
const EXOMOONS = {
  'Kepler-1625 b': { name: 'Kepler-1625 b-i',
    text: 'A candidate moon about the size of Neptune, from a timing offset and an extra dip in Hubble\'s light curve. Debated: a later analysis finds it unlikely; it is not confirmed.',
    refs: ['teachey', 'heller'] },
  'Kepler-1708 b': { name: 'Kepler-1708 b-i',
    text: 'A candidate moon about 2.6 times Earth\'s width, the one signal out of a survey of 70 cool giant planets that passed every test. Debated: a later analysis finds it unlikely; it is not confirmed.',
    refs: ['kipping', 'heller'] },
};
const studyLinks = refs => refs.map(k => `<a href="${esc(WORLD_STUDIES[k][1])}" target="_blank" rel="noopener noreferrer">${esc(WORLD_STUDIES[k][0])} ↗</a>`).join(' · ');

// The planet table's badges next to a name.
function worldStudyBadges(p) {
  const water = WATER_WORLDS[p.name], moon = EXOMOONS[p.name];
  return (water ? ` <abbr class="badge" title="${esc(`${water.label}: ${water.refs.map(k => WORLD_STUDIES[k][0]).join(', ')}`)}">${esc(water.badge)}</abbr>` : '')
    + (moon ? ` <abbr class="badge" title="${esc(`${moon.name}, a candidate moon (debated)`)}">MOON?</abbr>` : '');
}

// The planet profile: what studies say, under WHAT IT IS MADE OF.
function worldStudiesHtml(p) {
  const water = WATER_WORLDS[p.name], moon = EXOMOONS[p.name];
  return (water ? `<h3 class="facts-title">${esc(water.label.toUpperCase())}</h3><p>${esc(water.text)}</p>
      <p class="note">From: ${studyLinks(water.refs)}</p>` : '')
    + (moon ? `<h3 class="facts-title">A CANDIDATE MOON: ${esc(moon.name.toUpperCase())}</h3><p>${esc(moon.text)}</p>
      <p class="note">From: ${studyLinks(moon.refs)}. Drawn on the map as a faint dashed moon.</p>` : '');
}

// The system view: a candidate moon as a faint dotted orbit with a dim moon on it (20-system.js drawPlanet).
function drawCandidateMoon(ctx, x, y, size, t) {
  const r = size + 4;
  ctx.fillStyle = '#9fb4ff55';
  for (let k = 0; k < 16; k += 2) {   // every other step: dashed
    const a = k / 16 * Math.PI * 2;
    ctx.fillRect(Math.round(x + r * Math.cos(a)), Math.round(y + r * TILT * Math.sin(a)), 1, 1);
  }
  const a = t * 0.9;
  ctx.fillStyle = '#c8d0ffaa';
  ctx.fillRect(Math.round(x + r * Math.cos(a)), Math.round(y + r * TILT * Math.sin(a)), 1, 1);
}
