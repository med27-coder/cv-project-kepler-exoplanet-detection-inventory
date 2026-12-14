// ---------------------------------------------------------------- easter egg: the Tesla Roadster on its orbit (HX-2)
// Search ROADSTER, STARMAN or TESLA: the car the first Falcon Heavy sent round the Sun in 2018, where NASA JPL's
// Horizons puts it today, drawn with Earth's and Mars's orbits; its path since launch replays, lap by lap.
// docs/plans/HUMAN_EXPLORATION.md. Data: web/data/roadster.js (scripts/knowledge/fetch_roadster.py), loaded on
// demand. Telescopes last saw the car in March 2018: every later position is JPL's prediction, and the card says so.
const ROADSTER_QUERY = /^(the )?((tesla )?roadster|starman|tesla|elon'?s (car|roadster)|car in space)$/i;

let roadsterLoad = null, roadsterData = null;
function loadRoadster() {
  if (!roadsterLoad) {
    roadsterLoad = loadScript('data/roadster.js').then(() => (roadsterData = window.STARMAP_ROADSTER));
    roadsterLoad.catch(() => { roadsterLoad = null; });
  }
  return roadsterLoad;
}

const auKm = au => `${fmt(au * 149.6, au < 0.1 ? 1 : 0)} million km`;

// The Sun, Earth's and Mars's orbits, the car's path (every lap since 2018) and the three where they are today.
// The replay runs a glint along the path from launch to today, with the year on the strip.
function drawRoadsterScene(seconds) {
  const d = roadsterData, h = SH - STRIP;
  sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
  if (!d) { pixelText(sctx, 'LOADING', Math.round((SW - textWidth('LOADING')) / 2), Math.round(h / 2), '#9aa6d6'); return; }
  const k = (h / 2 - 8) / 1.72, cx = Math.round(SW / 2), cy = Math.round(h / 2);
  const at = ([x, y]) => [Math.round(cx + x * k), Math.round(cy - y * k)];
  const dots = (pts, colour, every = 1) => {
    sctx.fillStyle = colour;
    pts.forEach((p, i) => { if (i % every === 0) { const [x, y] = at(p); sctx.fillRect(x, y, 1, 1); } });
  };
  dots(d.earth, '#2f4f8a'); dots(d.mars, '#7a3a2a'); dots(d.path, '#5a1a24');
  disc(sctx, cx, cy, 4, '#ffd34d'); disc(sctx, cx - 1, cy - 1, 2, '#fff1b0');   // the Sun
  const [ex, ey] = at(d.earth_now), [mx, my] = at(d.mars_now);
  disc(sctx, ex, ey, 2, '#4a8fd6'); disc(sctx, mx, my, 2, '#d0603a');
  pixelText(sctx, 'EARTH', ex + 4, ey - 2, '#9fd8ff');
  pixelText(sctx, 'MARS', mx + 4, my - 2, '#ffb08a');
  const [rx, ry] = at(d.now.xy);   // the car today
  craftSprite(sctx, 'roadster', rx - 8, ry - 7, 1);
  pixelText(sctx, 'ROADSTER', rx + 10, ry - 4, '#ff8a8a');
  let label = `${d.now.date.slice(0, 4)} - ${fmt(d.now.sun_au, 2)} AU FROM THE SUN`;
  if (!REDUCED_MOTION) {   // the replay: launch to today in 14 seconds, then a pause on today
    const f = Math.min(1, (seconds % 18) / 14), i = Math.floor(f * (d.path.length - 1));
    const [gx, gy] = at(d.path[i]);
    sctx.fillStyle = '#fff3c4'; sctx.fillRect(gx - 1, gy, 3, 1); sctx.fillRect(gx, gy - 1, 1, 3);
    if (f < 1) label = `${2018 + Math.floor((38 + i * 5) / 365.25)} - ITS PATH SINCE LAUNCH`;   // points 5 days apart from 8 Feb
  }
  sctx.fillStyle = '#0b1024'; sctx.fillRect(0, SH - STRIP, SW, STRIP);
  pixelText(sctx, label, Math.round((SW - textWidth(label)) / 2), SH - STRIP + 8, '#ffd34d');
}

function showRoadster(updateHash = true) {
  selected = null;
  const token = ++selectToken;
  title.textContent = 'THE TESLA ROADSTER';
  info.innerHTML = '<p class="status">Loading…</p>';
  if (updateHash) history.replaceState(null, '', '#Roadster');
  setScene({ custom: seconds => drawRoadsterScene(seconds) });
  loadRoadster().then(d => {
    if (token !== selectToken) return;
    const now = d.now, a = (d.perihelion_au + d.aphelion_au) / 2, days = Math.round(365.25 * a ** 1.5);
    const passes = d.encounters.filter(e => e.body !== 'Moon').map(e => {
      const past = e.date <= now.date, wide = e.max_au - e.min_au > 0.01;
      return `<li><b>${esc(e.body)}, ${esc(niceDate(e.date))}</b>: ${past ? 'passed' : 'will pass'} ${esc(auKm(e.au))}
        away${wide ? ` (somewhere from ${esc(fmt(e.min_au * 149.6, 1))} to ${esc(auKm(e.max_au))})` : ''}</li>`;
    }).join('');
    info.innerHTML = `
      <p class="big">★ THE TESLA ROADSTER ★</p>
      <p>On 6 February 2018 the first Falcon Heavy carried a red Tesla Roadster into space, with a mannequin in a
         spacesuit, Starman, at the wheel. It was a test payload, and it never came back: the car goes round the Sun
         between Earth's orbit and Mars's, from ${esc(fmt(d.perihelion_au, 2))} to ${esc(fmt(d.aphelion_au, 2))} AU.
         One lap takes about ${esc(fmt(days))} days (Kepler's third law, from JPL's numbers).</p>
      <h3 class="facts-title">TODAY (${esc(niceDate(now.date))})</h3>
      <ul class="facts">
        <li>${esc(fmt(now.earth_km / 1e6, 1))} million km from Earth: its light takes ${esc(fmt(now.light_min, 1))} minutes to reach us.</li>
        <li>${esc(fmt(now.sun_au, 2))} AU from the Sun, ${esc(fmt(now.mars_au, 2))} AU from Mars.</li>
        <li>${esc(d.laps)} laps of the Sun completed since launch.</li>
      </ul>
      <h3 class="facts-title">CLOSE PASSES</h3>
      <ul class="facts">${passes}</ul>
      <p>Nobody has seen it since March 2018. Telescopes followed it for six weeks (${esc(d.observations)}
         measurements, ${esc(niceDate(d.observed_from))} to ${esc(niceDate(d.observed_to))}), and JPL calculates every
         position since from those. That is why the passes further ahead come with wider ranges: JPL's range is where
         the car could be, given what was measured.</p>
      <p>Source: <a href="${esc(d.link)}" target="_blank" rel="noopener noreferrer">NASA JPL Horizons ↗</a>, object
         -143205, trajectory solution ${esc(d.solution)}, read ${esc(niceDate(d.retrieved))}. It left from the pad Apollo 11
         used: search SPACEX for the launch site.</p>
      <p class="note">Pixel art by the Kepler Star Map: an impression, not a photograph · you found an easter egg!</p>`;
  }, () => { if (token === selectToken) info.innerHTML = '<p>The Roadster could not be loaded; check your connection.</p>'; });
}
