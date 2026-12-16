// ---------------------------------------------------------------- a moon's own page (SSR-2, SOLAR_SYSTEM_RENAISSANCE.md)
// A round moon opens from its planet's moon list into the same window, laid out like a planet's profile: its
// picture, what is measured (each value with its source), when it was found, and what NASA's page for it says,
// quoted word for word (scripts/knowledge/build_solar_system.py checks every sentence against the page). Only the
// moons with quoted lines have a page so far; they come one planet's family at a time. data/solar.js is loaded with
// the moon list (loadProfileMoons, 30c-planet.js).

// Achievements a moon's page completes (48-gallery.js): one page, or all of a set (the pages opened are kept in
// progress.moons). HIDDEN OCEANS: the moons NASA's pages say hide an ocean under their ice (Callisto's page says only
// that it may, so it is not one of them).
const MOON_PAGE_ACH = { Moon: 'where-people-walked' };
const OCEAN_MOONS = ['Europa', 'Ganymede', 'Enceladus', 'Titan'];

const moonHasPage = name => Boolean(window.STARMAP_SOLAR && window.STARMAP_SOLAR.moons[name]);
// A link to one of data/solar.js's sources, opening in a new tab: its name as the text, or a short `text` (then a
// screen reader hears "text: name", which starts with the words on screen, so a spoken "click NASA" still finds it).
// Used by every page built on solar.js (30c, 30e, 30i, 47n).
function solarLink(key, text = '') {
  const [name, url] = window.STARMAP_SOLAR.sources[key];
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${text ? ` aria-label="${esc(`${text}: ${name}`)}"` : ''}>${esc(text || name)}</a>`;
}

// The rows of WHAT IS MEASURED: [label, key, how to show the value]. A value the data lacks is left out.
const MOON_ROWS = [
  ['Radius', 'radius_km', v => `${fmt(v, 1)} km`],
  ['Mass', 'mass_kg', v => `${fmt(v / 5.972e24, 4)} x Earth's (${v.toExponential(3).replace('e+', ' x 10^')} kg)`],
  ['Density', 'density_kg_m3', v => `${fmt(v / 1000, 2)} g/cm³`],
  ['Gravity', 'surface_gravity_m_s2', v => `${fmt(v, 2)} m/s² (${fmt(v / 9.80665, 2)} x Earth's)`],
  ['Escape speed', 'escape_velocity_km_s', v => `${fmt(v, 1)} km/s`],
  ['Distance from its planet', 'distance_from_parent_km', v => `${fmt(v, 0)} km`],
  ['Orbit', 'orbital_period_d', v => `${fmt(v, 2)} days`],
  ['Turns once in', 'rotation_period_h', v => `${fmt(v / 24, 1)} days`],
  ['Day, sunrise to sunrise', 'day_length_h', v => `${fmt(v / 24, 1)} days`],
  ['Average temperature', 'mean_temperature_c', v => `${fmt(v, 0)} °C`],
  ['Air pressure at the ground', 'surface_pressure_bar', v => (v === 0 ? 'almost none' : `${fmt(v, 3)} bar`)],
];

function openMoonPage(name) {
  const solar = window.STARMAP_SOLAR, m = solar && solar.moons[name];
  if (!m || !profileDialog.open) return;
  const token = ++profileToken;
  profileDialog.dataset.moon = name;
  const cited = [];   // the sources in the order the page first cites them: [1], [2]...
  const src = k => {
    const s = solar.sources[k];
    if (!s) return '';
    if (!cited.includes(k)) cited.push(k);
    return `<a href="${esc(s[1])}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s[0])}">[${cited.indexOf(k) + 1}]</a>`;
  };
  const rows = MOON_ROWS.filter(([, key]) => m.values[key]).map(([label, key, show]) => {
    const [v, , from] = m.values[key];
    return `<tr><th scope="row">${esc(label)}</th><td>${esc(show(v))} <sup>${src(from)}</sup></td></tr>`;
  }).join('');
  const d = m.discovery;
  const found = d.known_since ? 'Known since prehistory: it is in the sky for everyone to see.'
    : `Found in ${d.year} by ${d.by}${d.source ? ` (${src(d.source)})` : ''}.`;
  const family = solar.round[m.parent] || [];
  const all = Object.values(solar.round).flat();
  profileDialog.innerHTML = `
    <div class="profile-head">
      <button type="button" class="ghost" id="profile-back" aria-label="Back to ${esc(m.parent)}">← ${esc(m.parent.toUpperCase())}</button>
      <span class="profile-steps"><span>ROUND MOON ${all.indexOf(name) + 1} / ${all.length}</span></span>
    </div>
    <h2 id="planet-view-title">${esc(name)}</h2>
    <p class="profile-status">MOON OF ${esc(m.parent.toUpperCase())}${family.length > 1 ? ` · one of its ${family.length} round moons`
      : ((window.STARMAP_MOONS && window.STARMAP_MOONS.planets[m.parent]) || []).length > 1 ? ' · its only round moon' : ' · its only moon'}</p>
    <figure class="profile-figure">
      <canvas width="120" height="120" role="img" aria-label="${esc(`Pixel picture of ${name}`)}"></canvas>
      <figcaption>PIXEL ART drawn from NASA's photographs of it.</figcaption>
    </figure>
    <h3 class="facts-title">WHAT IS MEASURED</h3>
    <table class="profile-facts"><tbody>${rows}</tbody></table>
    ${moonVisit(name, m, solar)}
    <h3 class="facts-title">WHO FOUND IT</h3>
    <p>${esc(found)}</p>
    <h3 class="facts-title">WHAT NASA SAYS ABOUT IT</h3>
    <ul class="facts">${m.features.map(([h, text, from]) => `<li><b>${esc(h)}</b>: "${esc(text)}" <sup>${src(from)}</sup></li>`).join('')}</ul>
    <p class="note">Each line is quoted word for word from NASA's page and checked against it when the map's data was
      built (${esc(solar.built)}).</p>
    <div class="flight-log"></div>
    ${moonSiblings(name, m.parent)}
    <h3 class="facts-title">SOURCES</h3>
    <ol class="facts">${cited.map(k => `<li>${solarLink(k)}</li>`).join('')}</ol>`;
  const canvas = profileDialog.querySelector('canvas');
  drawMoonPicture(canvas, name);
  fillFlightLog(profileDialog.querySelector('.flight-log'), name, m.parent, () => token === profileToken);   // 30g (SSR-3)
  profileDialog.querySelectorAll('[data-sibling]').forEach(b => b.addEventListener('click', () => {   // 30i (SSR-7)
    openMoonPage(b.dataset.sibling);
    profileDialog.querySelector('#profile-back').focus();
  }));
  const back = profileDialog.querySelector('#profile-back');
  back.addEventListener('click', () => { renderWorldProfile(); profileDialog.querySelector('#profile-back').focus(); });
  back.focus();
  if (!progress.moons.includes(name) && progress.moons.length < JOURNEY_LIMITS.moons) { progress.moons.push(name); saveProgress(); }
  if (MOON_PAGE_ACH[name]) achieve(MOON_PAGE_ACH[name]);
  if (OCEAN_MOONS.every(o => progress.moons.includes(o))) achieve('hidden-oceans');
  if (Object.values(solar.round).flat().every(o => progress.moons.includes(o))) achieve('round-moons');
}

function drawMoonPicture(canvas, name) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k++) {   // a few fixed background stars
    ctx.fillStyle = hash(`${name}s${k}`) < 0.2 ? '#9aa6d6' : '#3a4366';
    ctx.fillRect(Math.floor(hash(`${name}x${k}`) * W), Math.floor(hash(`${name}y${k}`) * H), 1, 1);
  }
  const art = name.toLowerCase();
  if (SOLAR_ART[art]) solarPlanet(ctx, W / 2, H / 2, { art, size: 40, noMoon: true }, -0.8, -0.6, 0);
}
