// ---------------------------------------------------------------- IF YOU COULD GO THERE on a moon's page (SSR-4)
// What a round moon's numbers would feel like, the moon-page twin of worldVisit (30c-planet.js). Every line is
// arithmetic on measured values: the moon's own (data/solar.js, JPL and NASA) and its planet's (SOLAR in 40-home.js,
// NASA's fact sheet), so each is tagged KNOWN. A value the data lacks leaves its line out: no temperature or air is
// guessed for a moon whose page has none (only the Moon's are measured in the data so far).
const G_SI = 6.674e-11, EARTH_G = 9.80665, EARTH_RADIUS_KM = 6371, AU_KM = 1.496e8, LIGHT_KM_S = 299792.458;

// "50 cm" or "3.2 m" or "77 m": how high a jump that lifts you 50 cm on Earth would go.
function jumpHeight(g) {
  const cm = 50 / g;
  return cm < 200 ? `${fmt(cm)} cm` : `${fmt(cm / 100, cm < 1000 ? 1 : 0)} m`;
}
// Angular width, in degrees, of a ball of radius r seen from distance d (same units).
const skyWidth = (r, d) => 2 * Math.atan(r / d) * 180 / Math.PI;

function moonVisit(name, m, solar) {
  const v = k => (m.values[k] ? m.values[k][0] : null);
  const lines = [];
  const add = text => lines.push(text);
  // Gravity, as on a planet's profile: a backpack and a jump.
  const gs = v('surface_gravity_m_s2');
  if (gs != null) {
    const g = gs / EARTH_G;
    add(`Gravity on its surface: you would feel light, ${fmt(g, g < 0.1 ? 3 : 2)} times your Earth weight. A 10 kg backpack would feel like ${fmt(10 * g, g < 0.1 ? 2 : 1)} kg, and a jump that lifts you 50 cm on Earth would lift you ${jumpHeight(g)}.`);
  }
  // Escape speed: NASA's value if the data has it, else from its mass and radius (the square root of 2GM/r).
  let escKm = v('escape_velocity_km_s');
  if (escKm == null && v('mass_kg') != null && v('radius_km') != null) escKm = Math.sqrt(2 * G_SI * v('mass_kg') / (v('radius_km') * 1000)) / 1000;
  if (escKm != null) add(`Anything thrown upward faster than about ${fmt(Math.round(escKm * 3600 / 10) * 10)} km/h would never fall back: it would escape ${name === "Moon" ? "the Moon" : name} for good.`);
  // Its planet in its sky, against the full Moon seen from Earth (worked out from the Moon's own values).
  const planet = SOLAR.planets.find(p => p.name === m.parent), moon = solar.moons.Moon;
  const d = v('distance_from_parent_km');
  if (planet && d != null && moon) {
    const fullMoon = skyWidth(moon.values.radius_km[0], moon.values.distance_from_parent_km[0]);
    const width = skyWidth(planet.radius * EARTH_RADIUS_KM, d), times = width / fullMoon;
    add(`When ${m.parent} is in its sky, it would look ${fmt(width, width < 10 ? 1 : 0)} degrees across: ${fmt(times, times < 10 ? 1 : 0)} times as wide as the full Moon looks from Earth.`);
  }
  // The Sun and the year: the moon goes round the Sun with its planet.
  if (planet && m.parent !== 'Earth') {
    const au = planet.sma, minutes = au * AU_KM / LIGHT_KM_S / 60;
    add(`The Sun would look ${fmt(au, 1)} times smaller than it does from Earth and give ${fmt(1 / au ** 2 * 100, au < 10 ? 1 : 2)}% of the light. Sunlight takes ${minutes < 120 ? `${fmt(minutes)} minutes` : `${fmt(minutes / 60, 1)} hours`} to get there (8 minutes to Earth).`);
    const years = planet.period / 365.25;
    add(`A year, once around the Sun with ${m.parent}, lasts ${fmt(years, years < 20 ? 1 : 0)} Earth years. ${12 / years >= 1 ? `Someone 12 years old on Earth would be ${fmt(12 / years, 1)} in its years.` : `Someone 12 years old on Earth would not have had a first birthday here yet: that comes at ${fmt(years)}.`}`);
  }
  // Only where the data measures them: the temperature and the air.
  if (v('mean_temperature_c') != null) add(`Its average temperature is about ${fmt(v('mean_temperature_c'))} °C${v('mean_temperature_c') < -78 ? ', colder than dry ice (-78 °C)' : ''}.`);
  if (v('surface_pressure_bar') === 0) add('There is almost no air: you would need a spacesuit to breathe.');
  if (!lines.length) return '';
  return `<h3 class="facts-title">IF YOU COULD GO THERE</h3><ul class="facts">${lines.map(l =>
    `<li>${esc(l)} <span class="badge">KNOWN</span></li>`).join('')}</ul>
    <p class="note">Worked out from the measured values above and ${esc(m.parent)}'s (NASA's fact sheet). KNOWN:
      arithmetic on measured values.</p>`;
}
