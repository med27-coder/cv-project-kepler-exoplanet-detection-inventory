// ---------------------------------------------------------------- the round moons as hidden easter eggs
// Searching a round moon that has its own page (30e-moon-page.js) finds it as an egg and opens that page, from its
// planet's profile in the Solar System (Charon's from Pluto's). Its name stays hidden in the Galleria until found.
// All 19 round moons are here; the family achievements (GALILEAN MOONS, SATURN'S SEVEN, URANUS'S FIVE) are EGG_SETS
// in 48-gallery.js, and ROUND MOONS (all 19 pages opened) is earned in 30e-moon-page.js.
const MOON_EGGS = {   // egg id -> [the moon's name in data/solar.js, its planet]
  moon: ['Moon', 'Earth'],
  io: ['Io', 'Jupiter'], europa: ['Europa', 'Jupiter'], ganymede: ['Ganymede', 'Jupiter'], callisto: ['Callisto', 'Jupiter'],
  mimas: ['Mimas', 'Saturn'], enceladus: ['Enceladus', 'Saturn'], tethys: ['Tethys', 'Saturn'], dione: ['Dione', 'Saturn'],
  rhea: ['Rhea', 'Saturn'], titan: ['Titan', 'Saturn'], iapetus: ['Iapetus', 'Saturn'],
  miranda: ['Miranda', 'Uranus'], ariel: ['Ariel', 'Uranus'], umbriel: ['Umbriel', 'Uranus'], titania: ['Titania', 'Uranus'],
  oberon: ['Oberon', 'Uranus'], triton: ['Triton', 'Neptune'], charon: ['Charon', 'Pluto'],
};
// "Europa Clipper" is the spacecraft (45-spaceflight.js); a bare "Europa" is the moon.
const MOON_EGG_QUERY = /^(?:the )?(moon|luna|io|europa|ganymede|callisto|mimas|enceladus|tethys|dione|rhea|titan|iapetus|miranda|ariel|umbriel|titania|oberon|triton|charon)$/i;

function moonEggFor(q) {
  const m = MOON_EGG_QUERY.exec(q);
  if (!m) return null;
  const key = m[1].toLowerCase();
  return key === 'luna' ? 'moon' : key;
}

let moonEggToken = 0;   // a newer search wins over a moon page still loading
function showMoonEgg(id, updateHash = true) {
  const [name, planet] = MOON_EGGS[id];
  showHome(updateHash);
  if (!openWorldProfile(planet)) return;
  const token = ++moonEggToken;
  loadProfileMoons().then(() => { if (token === moonEggToken) openMoonPage(name); }).catch(() => {});
}

// The egg card's picture: the moon's own art grid (30f-moon-art.js), lit from the upper left.
function moonEggBody(ctx, cx, cy, r, id) {
  const shade = (col, k) => {
    const n = parseInt(col.slice(1), 16);
    const ch = s => Math.round(((n >> s) & 255) * k);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  };
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const lit = (-dx * 0.6 - dy * 0.5) / r + Math.sqrt(Math.max(0, 1 - d2 / (r * r))) * 0.6;
      ctx.fillStyle = shade(moonPhotoArt(id, dx, dy, r), Math.min(1, Math.max(0.35, 0.55 + lit * 0.5)));
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
}
