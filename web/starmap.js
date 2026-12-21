// Kepler Star Map: pixel map of the Kepler field + pixel-art star systems.
// Data comes from data/systems.js (scripts/starmap/export_starmap.py). Everything is drawn
// procedurally on two small canvases, so a system costs a few numbers, not an image.
// Built by scripts/starmap/build_web.py from web/src/*.js: edit those, not this file.
(function () {
  'use strict';

  // Clickjacking guard. GitHub Pages can't send frame-ancestors / X-Frame-Options headers, and
  // browsers block a framed page from navigating the top window without a click. So inside another
  // site's frame, replace the page with a single link that opens the real one, and stop here.
  if (window.top !== window.self) {
    const link = document.createElement('a');
    link.href = window.location.href;
    link.target = '_top';
    link.rel = 'noopener';
    link.textContent = 'Open the Kepler Star Map ↗';
    document.body.replaceChildren(link);
    return;
  }

  const DATA = window.STARMAP;
  const COL = Object.fromEntries(DATA.columns.map((c, i) => [c, i]));
  const STARS = DATA.stars;
  const TAGS = DATA.tags;

  // System details (star facts, planets) live in data/details/NN.js and load on demand, one chunk of
  // ~100 systems at a time. A <script> rather than fetch(), so the page also works from file://.
  const DETAILS = new Map();       // system name -> details
  const chunkLoads = new Map();    // chunk number -> Promise
  window.STARMAP_DETAILS = (k, systems) => {
    for (const [name, d] of Object.entries(systems)) DETAILS.set(name, d);
  };
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.addEventListener('load', resolve);
      tag.addEventListener('error', () => { tag.remove(); reject(new Error('offline')); });
      document.head.appendChild(tag);
    });
  }
  function loadChunk(k) {
    if (!chunkLoads.has(k)) {
      const load = loadScript(`data/details/${String(k).padStart(2, '0')}.js`);
      load.catch(() => chunkLoads.delete(k));
      chunkLoads.set(k, load);
    }
    return chunkLoads.get(k);
  }
  // Calls done(details) right away when the chunk is already loaded (no flicker), else after loading.
  function withDetail(s, done, failed) {
    const name = s[COL.name];
    if (DETAILS.has(name)) { done(DETAILS.get(name)); return; }
    loadChunk(s[COL.chunk]).then(() => done(DETAILS.get(name)), failed);
  }
  const prefetch = s => { if (s && !DETAILS.has(s[COL.name])) loadChunk(s[COL.chunk]).catch(() => {}); };
  const SPOTLIGHT = [...DATA.spotlight].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const SG_THRESHOLD = DATA.sg_threshold ?? 0.5;
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LY_PER_PC = 3.26156;
  const MAX_QUERY = 60;   // longest search text accepted (input maxlength, links, lookups)

  const SOON = [
    'Soon to cross the stars',
    'Still warming up its engines',
    'Charting a course, check back soon',
  ];

  // ---------------------------------------------------------------- lookup
  const byName = new Map(), byKoi = new Map(), byKepid = new Map();
  for (const s of STARS) {
    byName.set(s[COL.name].toLowerCase(), s);
    if (s[COL.koi] != null) byKoi.set(s[COL.koi], s);
    byKepid.set(s[COL.kepid], s);
  }

  function find(query) {
    const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
    let m, s;
    if ((m = q.match(/^kepler[\s-]*(\d+)(?:\s*[a-z])?$/)) && (s = byName.get('kepler-' + Number(m[1])) || byName.get(`kepler-${Number(m[1])} ab`))) return s;
    if ((m = q.match(/^koi[\s-]*(\d+)(?:\.\d+)?$/)) && (s = byKoi.get(Number(m[1])))) return s;
    if ((m = q.match(/^k0*(\d+)\.\d{2}$/))) return byKoi.get(Number(m[1]));
    if ((m = q.match(/^(?:kic|kepid)?[\s-]*(\d{5,9})$/))) return byKepid.get(Number(m[1]));
    return byName.get(q) || byName.get((DATA.aliases || {})[q]?.toLowerCase());   // NASA's other names (export_starmap.py)
  }

  // ---------------------------------------------------------------- colours
  function starColor(teff) {
    if (teff == null) return '#fff1b0';
    if (teff < 3700) return '#ff8a5c';
    if (teff < 5200) return '#ffb36b';
    if (teff < 6000) return '#fff1b0';
    if (teff < 7500) return '#ffffff';
    return '#a8c8ff';
  }

  const PLANET_BANDS = [   // equilibrium temperature (K) -> canvas colour, CSS class (style.css)
    [1500, '#e8402a', 't-molten'],
    [700, '#ff9a3c', 't-scorching'],
    [350, '#f7e7a1', 't-hot'],
    [180, '#3a8f5c', 't-temperate'],
    [-Infinity, '#8fd3ff', 't-icy'],
  ];
  const band = teq => (teq == null ? null : PLANET_BANDS.find(([t]) => teq >= t));
  const planetColor = teq => band(teq)?.[1] ?? '#c0c6e0';
  const planetClass = teq => band(teq)?.[2] ?? '';
  const STATUSES = new Set(['confirmed', 'candidate', 'other']);
  function planetSize(radius) {   // Earth radii -> pixel radius
    if (radius == null || radius < 1.5) return 1;
    if (radius < 4) return 2;
    if (radius < 8) return 3;
    return 4;
  }

  const MAP_COLORS = { spot: '#ffd34d', spotDim: '#8a6d1f', likely: '#6cb4ff', unlikely: '#ff8c42' };   // blue / orange: safe for colour blindness (tests/test_palette.py)

  // ---------------------------------------------------------------- the site's version
  // One source of truth (docs/plans/TROPHIES_AND_DATA.md section 5): build_web.py stamps it on the page's script and
  // stylesheet links, and tests check it matches the top of CHANGELOG.md. Versions count up in the last number, one step per release
  // (1.9.1, 1.9.2, 1.9.3...; after 1.9.9 a fourth number: 1.9.9.1, 1.9.9.2...; a small follow-up before the next
  // planned release adds one more: 1.9.9.1.1), so they always read in order; no 2.0. HISTORY is what players read in the antenna's UPDATES tab, newest first: plain
  // words, no spoilers for hidden easter eggs, and only "new" and "fixed" (no technical or security details; those
  // live in CHANGELOG.md). Its first entry is the WHAT'S NEW the antenna announces.
  const HISTORY = [
    { v: '1.9.9.9.9.9', date: '20 Dec 2026', notes: [
      'Fixed: on phones the star system you pick now comes into view, with MAP to go back up.',
      'New: search for a planet like Mars or Jupiter to open its page.',
    ] },
    { v: '1.9.9.9.9.8', date: '20 Dec 2026', notes: [
      "New: Venus, Mars, Jupiter and Neptune are now drawn from NASA's photos of them.",
    ] },
    { v: '1.9.9.9.9.7.2', date: '19 Dec 2026', notes: [
      "Fixed: the welcome screen no longer shows on every refresh, only after you've been away an hour.",
    ] },
    { v: '1.9.9.9.9.7.1', date: '17 Dec 2026', notes: [
      'Fixed: the click no longer plays after dragging the map, or as a burst after the sound wakes.',
    ] },
    { v: '1.9.9.9.9.7', date: '16 Dec 2026', notes: [
      'New: a soft click when you press a button (switch it off in Settings).',
    ] },
    { v: '1.9.9.9.9.6', date: '16 Dec 2026', notes: [
      'Fixed: screen readers now hear what each page\'s picture shows.',
    ] },
    { v: '1.9.9.9.9.5', date: '16 Dec 2026', notes: [
      'New: see which spacecraft are on their way to each world, and hop between a planet\'s moons.',
    ] },
    { v: '1.9.9.9.9.4', date: '16 Dec 2026', notes: [
      'New: explore the edge of the Solar System, from the Kuiper Belt to its farthest worlds.',
      'New: every round moon now says what it would be like to stand there.',
    ] },
    { v: '1.9.9.9.9.3', date: '15 Dec 2026', notes: [
      'New: every world now has a flight log of the spacecraft that visited it.',
    ] },
    { v: '1.9.9.9.9.2', date: '15 Dec 2026', notes: [
      'New easter eggs have been added in a galaxy near you!',
    ] },
    { v: '1.9.9.9.9.1', date: '15 Dec 2026', notes: [
      'New easter eggs have been added in a galaxy near you!',
    ] },
    { v: '1.9.9.9.9', date: '15 Dec 2026', notes: [
      "New: Saturn's seven round moons, from Mimas to Titan, each with its own page and pixel art from NASA's photos.",
      'New: HIDDEN OCEANS, an achievement for visiting the moons with oceans under their ice.',
    ] },
    { v: '1.9.9.9.8', date: '15 Dec 2026', notes: [
      "New: Jupiter's four great moons, Io, Europa, Ganymede and Callisto, each with its own page: open them from Jupiter's moons.",
      "New: each of the four drawn in pixel art from NASA's photos of it.",
    ] },
    { v: '1.9.9.9.7', date: '15 Dec 2026', notes: [
      "New: the Moon has its own page: open it from Earth's moons for its measurements and what NASA says about it.",
      "New: a Solar System chapter in your achievements, and a pixel Moon drawn from NASA's photo.",
    ] },
    { v: '1.9.9.9.6', date: '15 Dec 2026', notes: [
      'New: water worlds and candidate moons, each with the study behind it, and two new achievements to earn.',
      'Fixed: planet profiles work out density and gravity from matching measurements, so many worlds now read correctly.',
    ] },
    { v: '1.9.9.9.5', date: '15 Dec 2026', notes: [
      'Fixed: the app on your phone keeps one copy of the map for offline use, instead of a new one with every update.',
    ] },
    { v: '1.9.9.9.4', date: '15 Dec 2026', notes: [
      'Fixed: keyboard and screen reader users stay on the welcome camp until they step in, and the EXPLORERS buttons say which craft they open.',
    ] },
    { v: '1.9.9.9.3', date: '14 Dec 2026', notes: [
      'New: the fun facts in the Galleria come in a new order each time you open a card.',
    ] },
    { v: '1.9.9.9.2.1', date: '14 Dec 2026', notes: [
      'Fixed: on wide screens your explorer badge no longer sits over the text above the search bar.',
    ] },
    { v: '1.9.9.9.2', date: '14 Dec 2026', notes: [
      'New: the welcome camp greets you on every visit, and any link you followed opens as soon as you step in. Play as a guest for now: accounts open in a later version.',
      'New: GET THE APP puts the star map on your iPhone or Android home screen, full-screen and working offline.',
      'Fixed: the link explaining how the IAU names objects works again.',
    ] },
    { v: '1.9.9.9.1', date: '14 Dec 2026', notes: [
      "New: EXPLORERS shows each craft's rocket, launch site and mass from NASA's records, where NASA has one.",
      'New: the legends in your night sky now show their figures once you reveal them.',
    ] },
    { v: '1.9.9.9', date: '14 Dec 2026', notes: [
      'New: twelve more spacecraft on the SPACECRAFT map, from five space agencies, drawn where NASA calculates they are today, including the Pioneers on their way out of the Solar System.',
      'Fixed: links to ESA mission pages work again.',
    ] },
    { v: '1.9.9.8', date: '14 Dec 2026', notes: [
      'New: search EXPLORERS for every spacecraft from every country that has left Earth orbit, where each one went and what it carried, with a filter by space programme and by world.',
    ] },
    { v: '1.9.9.7', date: '14 Dec 2026', notes: [
      'New: a new easter egg, drawn where NASA calculates it is today, with its close passes to come.',
    ] },
    { v: '1.9.9.6.1', date: '14 Dec 2026', notes: [
      'New: OPEN THE WELCOME SCREEN in Settings brings back the camp, now with your showcase trophies, badges and latest achievements. Click a trophy to see it in the Galleria.',
      'Fixed: Settings no longer shows an option before you have earned it.',
    ] },
    { v: '1.9.9.6', date: '14 Dec 2026', notes: [
      "New: the DISCOVERY TELESCOPES page (search TELESCOPES): every telescope in space that found planets, how many, and which of this map's worlds. A world's discovery credit opens its telescope.",
      'New: planet profiles add IF YOU COULD GO THERE: how heavy a backpack would feel, your age in its years, how its star looks in its sky and when its light left.',
      'New: seven new easter eggs to find in the Galleria.',
    ] },
    { v: '1.9.9.5', date: '13 Dec 2026', notes: [
      'New: every world now shows which missions observed it: the quarters Kepler watched it, the sectors TESS saw it again, and its star in Gaia.',
      "New: spacecraft you find now carry NASA's mission record: launch date, rocket, mass, and the team who ran them.",
      "New: a planet's profile has its own link, so you can share it or come straight back to it.",
    ] },
    { v: '1.9.9.4', date: '13 Dec 2026', notes: [
      'New: click any planet, on the drawing or in its table, to open its profile: a pixel picture, what is measured and what is not, what it is made of, and BACK or the arrows to move on.',
      'New: credit where it is due. Every world now names who found it, with which telescope, the paper that announced it, and who gave each of its names.',
      "New: the Solar System's planets list their moons, all 461 of them, each with the year it was found and who found it.",
    ] },
    { v: '1.9.9.3', date: '6 Dec 2026', notes: [
      "New: research dossiers on every world card: why it matters, both models' notes, its history paper by paper, its measurements and a map of related worlds.",
      'New: guided tours and a daily expedition through notable worlds, in the Galleria\'s TOURS tab, with four new achievements.',
      "New: the Research Journal (RESEARCH tab): Star Gazer's and Colossus's dated predictions, their debates, and your own record, all settled by NASA's rulings.",
    ] },
    { v: '1.9.9.2.7', date: '5 Dec 2026', notes: [
      "New: the observer's camp: a night campsite welcomes new explorers, and START EXPLORING lifts your eyes from the fire into Kepler's sky.",
    ] },
    { v: '1.9.9.2.6', date: '1 Dec 2026', notes: [
      'New: your first star system now lights the North Star in your night sky, with a tip on finding it in the real sky.',
    ] },
    { v: '1.9.9.2.5', date: '30 Nov 2026', notes: [
      'New: the night sky now has two views. REAL SKY shows the real constellations, and LEGENDS shows figures of our own drawn from the same stars.',
      'New: light three stars of a legend to reveal its figure, and see which legend each star belongs to.',
      'New: the final mission is now visible from your first day, with your progress toward it.',
    ] },
    { v: '1.9.9.2.4', date: '29 Nov 2026', notes: [
      'New: your night sky. Every achievement is now a star in a real constellation, and it lights up when you earn it. Find it in the NIGHT SKY tab.',
      'New: pick any star to see its achievement, how far along you are and what comes next, and export your achievements as a spreadsheet.',
    ] },
    { v: '1.9.9.2.3', date: '29 Nov 2026', notes: [
      'New: universe navigation has been improved. Scales now show where you are in the universe, from the Sun to the observable universe.',
      "New: Kepler's field remains the map you explore, while the larger scales serve as a cosmic atlas.",
    ] },
    { v: '1.9.9.2.2', date: '29 Nov 2026', notes: [
      'New: your explorer profile now tracks your exploring pace: active days, finds per day, recent finds, your favourite group and more.',
      "New: the profile's suggested next achievement now follows on from the ones you have already earned.",
    ] },
    { v: '1.9.9.2.1', date: '28 Nov 2026', notes: [
      "New: milestones in your Captain's Log, starting with your 10th call on a candidate.",
    ] },
    { v: '1.9.9.2', date: '28 Nov 2026', notes: [
      "New: the Explorer Update. Your Captain's Log tells your journey day by day, in the LOG tab.",
      'New: pick a favourite world with the star beside any planet in a system, and add a motto. Both go on your explorer card.',
    ] },
    { v: '1.9.9.1.4', date: '28 Nov 2026', notes: [
      'New: the explorer card. Your profile shows it, and it downloads bigger, with your rarest and newest finds, your calls and the day you started.',
      'Fixed: badges and trophies on your profile sit side by side.',
    ] },
    { v: '1.9.9.1.3', date: '28 Nov 2026', notes: [
      'New: your explorer profile. Click your star at the top of the page to see your newest and rarest finds, what to chase next, and how far along each collection is.',
      'New: your badges and showcase trophies now live on your profile, and the top of the page shows how far along you are.',
    ] },
    { v: '1.9.9.1.2', date: '28 Nov 2026', notes: [
      'New: keep your whole journey in one Explorer Archive file, to back it up or move it to another browser.',
      'New: a dashboard for your predictions: how many came true, how long NASA took, and how often you agreed with the AIs.',
      'New: updates from the antenna now say what kind of message they are and who sent them.',
    ] },
    { v: '1.9.9.1.1', date: '21 Oct 2026', notes: [
      "New: the Earth above the Moon now looks like NASA's photos taken from there, half lit by day and nearly full through the lunar night.",
    ] },
    { v: '1.9.9.1', date: '18 Oct 2026', notes: [
      'New: a second opinion on giant candidates. Their case files can switch to Colossus, an experimental AI made for giant planets, to compare with Star Gazer.',
      'New: two more achievements for finding out about the AIs behind the map.',
    ] },
    { v: '1.9.9', date: '18 Oct 2026', notes: [
      'New: two rovers hidden on the Moon, the first ever to drive on another world and the first on its far side, each with its own scene.',
      'New: meteors. A real-looking one now streaks across the night sky behind the page, and somewhere in orbit you can catch them.',
      'Fixed: a few systems Kepler found outside its usual list now show their Kepler names (one appeared as "2MASS J19383260+4603591"), all their planets, and what makes them unusual.',
    ] },
    { v: '1.9.8', date: '18 Oct 2026', notes: [
      'New: another rover to find on Mars, the first one from outside the United States, with its own scene.',
    ] },
    { v: '1.9.7', date: '18 Oct 2026', notes: [
      'Fixed: the next-planets list could be replaced by a star that was still loading.',
    ] },
    { v: '1.9.6', date: '18 Oct 2026', notes: [
      'Fixed: the lost astronaut spins more smoothly, with crisp edges.',
    ] },
    { v: '1.9.5', date: '18 Oct 2026', notes: [
      "New: one of the dwarf planets has a fresh look, closer to NASA's, with its two moons on their tilted orbits.",
    ] },
    { v: '1.9.4', date: '18 Oct 2026', notes: [
      'New: a nearby star you can visit now, even though Kepler never looked at it. Something small glints there.',
      'Fixed: systems whose catalog numbers put a planet inside its star now explain why.',
    ] },
    { v: '1.9.3', date: '18 Oct 2026', notes: [
      'New: the Hubble Space Telescope can be found now, circling the Earth.',
      'Fixed: small improvements to the Galleria fun facts.',
    ] },
    { v: '1.9.2', date: '18 Oct 2026', notes: [
      'Fixed: a star still loading could replace the page you had moved on to.',
    ] },
    { v: '1.9.1', date: '18 Oct 2026', notes: [
      'New: an UPDATES tab in this transmission, with everything added and fixed, version by version.',
      'Fixed: the search box now ignores emojis.',
    ] },
    { v: '1.9.0', date: '18 Oct 2026', notes: [
      "New: two more rovers to find, NASA's twins of 2004, each with its own scene on Mars.",
      'New: every rover you find now rolls by behind the farm on Mars.',
      'Fixed: small bugs.',
    ] },
    { v: '1.8.0', date: '18 Oct 2026', notes: [
      'New: dwarf planets you find join the Solar System drawing, out where they really orbit.',
      'New: a second loading screen, an astronomer at a telescope under twinkling stars.',
    ] },
    { v: '1.7.0', date: '18 Oct 2026', notes: [
      'New: the very first rover on Mars, from 1997, is hidden somewhere. The farm on Mars has a clue outside its Hab.',
    ] },
    { v: '1.6.0', date: '18 Oct 2026', notes: [
      'New: fresh pixel art for every spacecraft and rover: bigger, shaded and easier to tell apart.',
      'Fixed: bugs in how the pixel art is made.',
    ] },
    { v: '1.5.0', date: '18 Oct 2026', notes: [
      'New: every easter egg you find has FUN FACTS in the Galleria, and the story of why it was hidden here.',
    ] },
    { v: '1.4.0', date: '18 Oct 2026', notes: [
      'New: some spacecraft open their own animated scenes on Mars. Try searching for the rovers you know.',
    ] },
    { v: '1.3.1', date: '18 Oct 2026', notes: [
      'New: better photos for some Galleria cards.',
    ] },
    { v: '1.3.0', date: '18 Oct 2026', notes: [
      'New: arrows on the Galleria cards (and the arrow keys) to step from card to card.',
    ] },
    { v: '1.2.1', date: '18 Oct 2026', notes: [
      "Fixed: the astronaut's wardrobe buttons and outfit count.",
    ] },
    { v: '1.2.0', date: '18 Oct 2026', notes: [
      'New: the two Voyagers are now two easter eggs, each with its own story.',
      'Fixed: the 8-bit fanfare sometimes stayed silent. It is now on from the start (switch it off in Settings).',
    ] },
    { v: '1.1.0', date: '18 Oct 2026', notes: [
      'New: sky watch. Comets and asteroids cross the Kepler map every few minutes: click one to catch it.',
      'New: six achievements for catching them, and something stranger passing by now and then.',
      'Fixed: small bugs.',
    ] },
    { v: '1.0.0', date: '18 Oct 2026', notes: [
      'The first full release: 3,600+ Kepler stars, their planets in pixel art, the Galleria collecting game, and the UNIVERSE view.',
    ] },
  ];
  const VERSION = HISTORY[0].v;
  const RELEASE_NOTES = HISTORY[0].notes;

  // ---------------------------------------------------------------- transmissions
  // Everything the antenna's UPDATES tab lists, in the shape of a future `transmissions` table (one row each): id,
  // category, from, title, body (lines), date (YYYY-MM-DD) and, for patch notes, the version. Still shipped in the
  // code with each release. Every release in HISTORY becomes PATCH NOTES from MISSION CONTROL; the other kinds go in
  // MORE_TRANSMISSIONS, written by hand (same rules as HISTORY: plain words, no spoilers, nothing technical). Notes
  // FROM STAR GAZER or COLOSSUS must come from real data (a NASA ruling, a score), never invented
  // (docs/plans/KNOWLEDGE_AND_RESEARCHERS.md).
  const TRANSMISSION_KINDS = { 'patch-notes': 'PATCH NOTES', 'developer-log': 'DEVELOPER LOG',
                               'mission-update': 'MISSION UPDATE', announcement: 'ANNOUNCEMENT' };
  const TRANSMISSION_SENDERS = ['MISSION CONTROL', 'STAR GAZER', 'COLOSSUS'];
  const MORE_TRANSMISSIONS = [
    // { id: 'log-2026-12-01', category: 'developer-log', from: 'MISSION CONTROL', title: '...', body: ['...'], date: '2026-12-01' },
  ];
  const HISTORY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const historyDay = d => {   // '21 Oct 2026' -> '2026-10-21'
    const [day, month, year] = d.split(' ');
    return `${year}-${String(HISTORY_MONTHS.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  };
  const TRANSMISSIONS = [   // newest first; a stable sort keeps HISTORY's order within a day
    ...HISTORY.map(h => ({ id: `v${h.v}`, category: 'patch-notes', from: 'MISSION CONTROL', title: `V${h.v}`,
                           body: h.notes, date: historyDay(h.date), version: h.v })),
    ...MORE_TRANSMISSIONS,
  ].filter(t => TRANSMISSION_KINDS[t.category] && TRANSMISSION_SENDERS.includes(t.from))
   .sort((a, b) => b.date.localeCompare(a.date));

  // ---------------------------------------------------------------- sky events: comets, asteroids, the odd UFO
  // Every 3 to 6 minutes of use, something crosses the Kepler field map: a comet (a bright head, a curved dust
  // tail and a faint blue ion tail, both pointing away from the Sun, off to the left) or a dark tumbling asteroid.
  // Rarely, after a while, a flying saucer zooms past, and 2 times in 5 an asteroid tumbles by behind it (WHAT WAS
  // THAT?). Click one while it's on screen to catch it (SKY WATCH achievements). Designs and science:
  // docs/plans/done/SKY_EVENTS_DRAFTS.md, concept art pixel-art/concepts/draft_{comet_v3,asteroid_v2,ufo_space_*}.gif.
  // Drawn on the map's own frames (~8 fps, 10-map.js calls drawSkyEvent), so it stops when the page is idle or
  // hidden; never with reduced motion or the animation off; half as often in battery-saver mode.
  const SKY_MIN_S = 180, SKY_MAX_S = 360, UFO_AFTER_S = 600, UFO_CHANCE = 0.08, UFO_ROCK_CHANCE = 0.4;
  const SKY_DURATION = { comet: 16, asteroid: 10, ufo: 5 };   // seconds on screen
  let skyEvent = null, skyClock = 0, skyNext = SKY_MIN_S + Math.random() * (SKY_MAX_S - SKY_MIN_S), skyLastT = 0, skyBurst = null;

  // Sprites are gathered first, then drawn with a one-pixel ring of dark sky around them, so they stand out from
  // the crowded star field behind.
  const skyPixels = new Map();
  function skyPut(x, y, col, ring = true) { skyPixels.set(`${Math.round(x)},${Math.round(y)}`, [col, ring]); }   // ring: false for glows
  function flushSky() {
    mctx.fillStyle = '#070b1a';
    for (const [key, [, ring]] of skyPixels) {
      if (!ring) continue;
      const [x, y] = key.split(',').map(Number);
      mctx.fillRect(x - 1, y - 1, 3, 3);
    }
    for (const [key, [col]] of skyPixels) {
      const [x, y] = key.split(',').map(Number);
      mctx.fillStyle = col;
      mctx.fillRect(x, y, 1, 1);
    }
    skyPixels.clear();
  }

  function startSkyEvent(kind, withRock = false) {
    const W = 192, H = 192, r = Math.random;
    if (kind === 'comet') {   // drifts slowly towards the Sun (left), tails streaming behind it to the right
      const y0 = 30 + r() * 120;
      skyEvent = { kind, x0: W + 40, y0, x1: -40, y1: y0 + (r() - 0.5) * 60 };
    } else if (kind === 'asteroid') {
      const fromLeft = r() < 0.5, y0 = 20 + r() * 150;
      skyEvent = { kind, x0: fromLeft ? -8 : W + 8, y0, x1: fromLeft ? W + 8 : -8, y1: 20 + r() * 150 };
    } else {
      const y0 = 40 + r() * 100;
      skyEvent = { kind, x0: -16, y0, x1: W + 16, y1: y0 + (r() - 0.5) * 30, withRock };
    }
    Object.assign(skyEvent, { age: 0, spin: r() * 6 });
  }

  function skyPosition(e) {
    const f = e.age / SKY_DURATION[e.kind];
    return [e.x0 + (e.x1 - e.x0) * f, e.y0 + (e.y1 - e.y0) * f];
  }

  // A comet after real photos (Comet Lovejoy from the ISS): tiny bright head, soft coma, dithered dust plume that
  // widens, fades and curves gently; a faint thin ion tail just off it. The Sun is to the left, so both point right.
  function drawComet(hx, hy) {
    const L = 44;
    for (let u = 1; u < L; u++) {
      const half = 0.8 + u * 0.17, bend = (u / L) ** 2 * 6;
      for (let v = -Math.ceil(half); v <= Math.ceil(half); v++) {
        const x = Math.round(hx + u), y = Math.round(hy - u * 0.3 + v + bend);
        const dust = (1 - u / L) ** 1.3 * Math.max(0, 1 - (v / half) ** 2);
        if (dust > (BAYER[y & 3][x & 3] + 0.5) / 16) skyPut(x, y, dust > 0.6 ? '#ffffff' : dust > 0.35 ? '#f4ecd6' : dust > 0.18 ? '#c9bfa4' : '#7a735f', false);
      }
      if (u > 2 && u % 2 === 0 && u < L * 0.9) skyPut(hx + u, hy - u * 0.42 - 1.5, u < 14 ? '#9fc8f0' : '#4a78b8', false);   // ion tail
    }
    for (const [dx, dy] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) skyPut(hx + dx, hy + dy, '#bfe0ff');   // the coma
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) skyPut(hx + dx, hy + dy, '#ffffff');   // the bright head
  }

  // An asteroid: a dark, lumpy rock lit from the left, tumbling; no glow, no tail.
  const ROCK = ['..aab..', '.aabbbc', 'aabbkbc', 'abbbbcc', '.bkbcc.', '..bcc..', '.......'];
  const ROCK_INK = { a: '#d8d0c0', b: '#9a9284', c: '#5e584f', k: '#6e675c' };   // sunlit, with two craters
  function drawAsteroid(x, y, spin) {
    const q = Math.floor(spin) % 4;   // four tumbling poses: the rock turned a quarter each time
    ROCK.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const [px, py] = [[c, r], [6 - r, c], [6 - c, 6 - r], [r, 6 - c]][q];
      skyPut(x - 3 + px, y - 3 + py, ROCK_INK[ch]);
    }));
  }

  // The saucer (after the user's reference): a silver disc, a glass dome with two little green aliens, rim lights
  // chasing round, bobbing as it goes.
  const SAUCER = ['....ddddd....', '...dgdddgd...', '..ssssssssss.', '.sSSSSSSSSSs.', 'sSlSSlSSlSSls', '.sssssssssss.', '...mm...mm...'];
  const SAUCER_INK = { d: '#9fd8ff', g: '#4fd17a', s: '#d6dae2', S: '#9aa6b8', m: '#6f7d96' };
  function drawUfo(x, y, t) {
    const lights = ['#ffd34d', '#ff6ec7', '#7ff0e0'];
    let k = 0;
    SAUCER.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      skyPut(x - 6 + c, y - 3 + r, ch === 'l' ? lights[(k++ + Math.floor(t * 6)) % 3] : SAUCER_INK[ch]);
    }));
  }

  function drawSkyEvent(t) {   // t: milliseconds (the map's frame time)
    const dt = Math.min(0.5, Math.max(0, (t - skyLastT) / 1000));
    skyLastT = t;
    if (REDUCED_MOTION || !t) return;
    if (skyBurst) {   // a little sparkle where something was caught
      skyBurst.age += dt;
      const k = Math.round(skyBurst.age * 10);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) skyPut(skyBurst.x + dx * (1 + k), skyBurst.y + dy * (1 + k), k % 2 ? '#ffd34d' : '#ffffff');
      flushSky();
      if (skyBurst.age > 0.6) skyBurst = null;
    }
    if (!skyEvent) {
      skyClock += dt * (SYSTEM_MS > 1000 / 20 ? 0.5 : 1);   // battery saver: half as often
      if (skyClock < skyNext) return;
      skyNext = skyClock + SKY_MIN_S + Math.random() * (SKY_MAX_S - SKY_MIN_S);
      if (skyClock > UFO_AFTER_S && Math.random() < UFO_CHANCE) startSkyEvent('ufo', Math.random() < UFO_ROCK_CHANCE);
      else startSkyEvent(Math.random() < 0.5 ? 'comet' : 'asteroid');
    }
    const e = skyEvent;
    e.age += dt;
    if (e.age > SKY_DURATION[e.kind]) { skyEvent = null; return; }
    const [x, y] = skyPosition(e), s = t / 1000;
    if (e.kind === 'comet') drawComet(x, y);
    else if (e.kind === 'asteroid') drawAsteroid(x, y, e.spin + s * 2.5);
    else {
      if (e.withRock) {   // behind the saucer, going the other way: WHAT WAS THAT?
        const f = e.age / SKY_DURATION.ufo;
        drawAsteroid(192 * (1 - f) + 10, e.y0 + 12 - f * 20, e.spin + s * 4);
        if (f > 0.3 && f < 0.7) achieve('what-was-that');
      }
      drawUfo(x, y + Math.round(Math.sin(s * 5) * 1.5), s);
    }
    flushSky();
  }

  // The map's pointer handlers (10-map.js) ask here first. A generous target: these are small and moving.
  function skyEventAt(px, py) {
    if (!skyEvent) return false;
    const [x, y] = skyPosition(skyEvent), reach = skyEvent.kind === 'ufo' ? 9 : 7;
    return Math.hypot(px - x, py - y) <= reach;
  }
  function catchSkyEvent(px, py) {
    if (!skyEventAt(px, py)) return false;
    const kind = skyEvent.kind, [x, y] = skyPosition(skyEvent);
    skyEvent = null;
    skyBurst = { x, y, age: 0 };
    const key = { comet: 'comets', asteroid: 'asteroids', ufo: 'ufos' }[kind];
    progress[key] += 1;
    saveProgress();
    const n = progress[key];
    if (kind === 'comet') { achieve('comet-catcher'); if (n >= 5) achieve('tail-chaser'); }
    if (kind === 'asteroid') { achieve('rock-hound'); if (n >= 10) achieve('asteroid-catcher'); }
    if (kind === 'ufo') achieve('ufo-spotter');
    hoverLine.textContent = `▸ Caught ${kind === 'ufo' ? 'the saucer' : `a ${kind}`}! (${n} so far)`;
    return true;
  }
  // Browser tests can summon an event at once (only under automation: no achievements for free).
  if (navigator.webdriver) {
    window.__skyEvent = (kind, rock) => {   // returns where it is, in map pixels
      startSkyEvent(kind, rock);
      skyEvent.age = SKY_DURATION[kind] / 2;
      skyEvent.x0 = skyEvent.x1 = 96; skyEvent.y0 = skyEvent.y1 = 96;   // parked mid-map, so a test can click it
      return skyPosition(skyEvent);
    };
  }

  // ---------------------------------------------------------------- map
  const map = document.getElementById('map');
  const mctx = map.getContext('2d');
  const MW = map.width, MH = map.height, PAD = 6;
  const ZOOMS = [1, 2, 4, 8];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // RA scaled by cos(dec), east to the left as on the sky. `home` is each star's position
  // at zoom 1, in map pixels (unrounded, so zooming in spreads crowded stars apart).
  const ras = STARS.map(s => s[COL.ra]), decs = STARS.map(s => s[COL.dec]);
  const dec0 = (Math.min(...decs) + Math.max(...decs)) / 2;
  const cosd = Math.cos(dec0 * Math.PI / 180);
  const xs = ras.map(r => -r * cosd), ys = decs.map(d => -d);
  const xMin = Math.min(...xs), yMin = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - xMin, Math.max(...ys) - yMin);
  const scale = (Math.min(MW, MH) - 2 * PAD) / span;
  const offX = (MW - (Math.max(...xs) - xMin) * scale) / 2;
  const offY = (MH - (Math.max(...ys) - yMin) * scale) / 2;
  const home = STARS.map((s, i) => [offX + (xs[i] - xMin) * scale, offY + (ys[i] - yMin) * scale]);
  const toHome = (ra, dec) => [offX + (-ra * cosd - xMin) * scale, offY + (-dec - yMin) * scale];

  // Kepler's 21 CCD modules (data/ccd.js, scripts/starmap/make_ccd_footprint.py): why the stars sit in squares.
  const CCD = (window.STARMAP_CCD || []).map(poly => poly.map(([ra, dec]) => toHome(ra, dec)));
  let showCcd = true;

  // Depth view: the field seen from the side. Earth on the left, each star at its distance (NASA /
  // Gaia); its height is its angle from the field's centre times its distance, so the field opens
  // out as the cone Kepler looked down. Stars without a distance are left out.
  let depth = false;
  const DEPTH = (() => {
    const dists = STARS.map(s => s[COL.dist]).filter(d => d != null).sort((a, b) => a - b);
    const far = dists[Math.floor(dists.length * 0.98)] || 1;   // the farthest 2% sit at the edge
    const x0 = PAD + 12, w = MW - x0 - PAD;
    const pos = STARS.map((s, i) => {
      const d = s[COL.dist];
      if (d == null) return [-99, -99];
      const f = Math.min(1, d / far);
      return [x0 + f * w, MH / 2 + (home[i][1] - MH / 2) * f * 0.95];
    });
    return { far, x0, w, pos };
  })();
  const starIndex = new Map(STARS.map((s, i) => [s, i]));

  // Colour of each star: drawn systems bright, "soon" systems dim, scored candidates by verdict.
  const starColors = STARS.map(s => {
    const mag = s[COL.kepmag] ?? 15;
    const light = Math.round(255 - Math.min(Math.max(mag - 9, 0), 8) * 14);   // brighter = lower mag
    if (s[COL.sg] != null && !s[COL.nconf]) return s[COL.sg] >= SG_THRESHOLD ? MAP_COLORS.likely : MAP_COLORS.unlikely;
    if (s[COL.drawn]) return `rgb(${light - 30},${light - 15},${light})`;
    return `rgb(${light * 0.35 | 0},${light * 0.4 | 0},${light * 0.55 | 0})`;
  });

  // Highlights: light up the systems that match, dim the rest. The tags are worked out by the
  // export (candidates count only once Star Gazer calls them planets), so no details are needed.
  const HIGHLIGHTS = {
    hz: ['habitable zone', TAGS.hz],
    earth: ['Earth-sized', TAGS.earth],
    multi: ['5+ planets', TAGS.multi],
    giant: ['giant planets', TAGS.giant],
    tess: ['seen by TESS', TAGS.tess],
    ...(TAGS.twosuns ? { twosuns: ['two suns', TAGS.twosuns] } : {}),   // planets around two stars
  };
  const highlightSets = Object.fromEntries(Object.entries(HIGHLIGHTS).map(([key, [, bit]]) =>
    [key, new Set(STARS.filter(s => s[COL.tags] & bit))]));
  let highlight = null;

  // View: the map point shown at the canvas centre, and the zoom factor.
  const view = { zoom: 1, cx: MW / 2, cy: MH / 2 };
  let screen = [];   // each star's canvas position for the current view
  const toCanvas = ([x, y]) => [Math.round((x - view.cx) * view.zoom + MW / 2),
                                Math.round((y - view.cy) * view.zoom + MH / 2)];
  const toMap = (sx, sy) => [(sx - MW / 2) / view.zoom + view.cx, (sy - MH / 2) / view.zoom + view.cy];

  // The real Milky Way behind the stars: Gaia DR3, pixelated, made by scripts/starmap/make_sky_backdrop.py
  // in this map's projection (it covers the map at zoom 1). The map works without it.
  const sky = new Image();
  sky.addEventListener('load', () => renderBase());
  sky.src = 'sky.png';

  const base = document.createElement('canvas');   // all stars for the current view, redrawn on change
  base.width = MW; base.height = MH;
  function renderDepth(b) {
    screen = DEPTH.pos.map(([x, y]) => [Math.round(x), Math.round(y)]);
    b.fillStyle = '#070b1a';
    b.fillRect(0, 0, MW, MH);
    const ex = PAD + 4, ey = MH / 2;
    b.fillStyle = '#1e2550';   // the cone Kepler looked down
    for (let x = DEPTH.x0; x < MW - PAD; x += 2) {
      const f = (x - DEPTH.x0) / DEPTH.w, half = (MH / 2 - PAD) * 0.95 * f;
      b.fillRect(x, Math.round(ey - half), 1, 1);
      b.fillRect(x, Math.round(ey + half), 1, 1);
    }
    const lyPerPx = DEPTH.far * LY_PER_PC / DEPTH.w;
    const step = lyPerPx * DEPTH.w > 6000 ? 2000 : 1000;
    for (let ly = step; ly / LY_PER_PC < DEPTH.far; ly += step) {   // distance ticks
      const x = Math.round(DEPTH.x0 + ly / lyPerPx);
      b.fillStyle = '#3a4888';
      b.fillRect(x, MH - PAD - 6, 1, 3);
      pixelText(b, `${ly / 1000}K LY`, x - 8, MH - PAD - 1 - 5 + 6, '#5a6aa0');
    }
    b.fillStyle = '#4f9a46';   // Earth, with a label
    b.fillRect(ex - 1, ey - 1, 3, 3);
    b.fillStyle = '#2f6fd0';
    b.fillRect(ex, ey - 1, 1, 1);
    pixelText(b, 'EARTH', ex - 1, ey - 9, '#9fd8ff');
    pixelText(b, 'SIDE VIEW', MW - PAD - textWidth('SIDE VIEW'), PAD, '#5a6aa0');
  }

  function drawCcd(b) {
    b.fillStyle = '#2b3566';
    for (const poly of CCD) {
      for (let k = 0; k < poly.length; k++) {
        const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % poly.length];
        const n = Math.ceil(Math.hypot(bx - ax, by - ay) * view.zoom);
        for (let j = 0; j <= n; j++) {
          const [x, y] = toCanvas([ax + (bx - ax) * j / n, ay + (by - ay) * j / n]);
          if (x >= 0 && y >= 0 && x < MW && y < MH) b.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  function renderBase() {
    const b0 = base.getContext('2d');
    if (depth) {
      renderDepth(b0);
      drawStars(b0, 1);
      return;
    }
    const half = MW / 2 / view.zoom;
    view.cx = clamp(view.cx, half, MW - half);
    view.cy = clamp(view.cy, half, MH - half);
    screen = home.map(toCanvas);
    const b = base.getContext('2d');
    b.fillStyle = '#070b1a';
    b.fillRect(0, 0, MW, MH);
    if (sky.complete && sky.naturalWidth) {
      b.imageSmoothingEnabled = false;
      b.drawImage(sky, MW / 2 - view.cx * view.zoom, MH / 2 - view.cy * view.zoom, MW * view.zoom, MH * view.zoom);
    }
    if (showCcd) drawCcd(b);
    drawStars(b, view.zoom >= 4 ? 2 : 1);
    document.getElementById('zoom-level').textContent = `${view.zoom}×`;
    map.classList.toggle('zoomed', view.zoom > 1);
  }

  function drawStars(b, size) {
    const lit = highlight && highlightSets[highlight];
    STARS.forEach((s, i) => {
      const [x, y] = screen[i];
      if (x < -2 || y < -2 || x > MW + 2 || y > MH + 2) return;
      if (lit && lit.has(s)) {
        b.fillStyle = '#b56cff';   // highlight: violet, distinct for every colour vision
        b.fillRect(x - 1, y - 1, size + 1, size + 1);
      } else {
        b.fillStyle = starColors[i];
        b.globalAlpha = lit ? 0.3 : 1;
        b.fillRect(x, y, size, size);
        b.globalAlpha = 1;
      }
    });
  }

  function setZoom(zoom, anchor) {   // anchor: canvas point that stays put (default: centre)
    zoom = clamp(zoom, ZOOMS[0], ZOOMS[ZOOMS.length - 1]);
    if (zoom === view.zoom) return;
    if (zoom === ZOOMS[ZOOMS.length - 1]) achieve('eagle');
    const [ax, ay] = anchor || [MW / 2, MH / 2];
    const [mx, my] = toMap(ax, ay);
    view.zoom = zoom;
    view.cx = mx - (ax - MW / 2) / zoom;
    view.cy = my - (ay - MH / 2) / zoom;
    renderBase();
  }
  // Buttons and keys zoom around the selected star when it's on screen, else the centre.
  function stepZoom(dir, anchor) {
    if (depth) return;
    if (!anchor && selected) {
      const [x, y] = toCanvas(home[starIndex.get(selected)]);
      if (x >= 0 && y >= 0 && x <= MW && y <= MH) anchor = [x, y];
    }
    setZoom(ZOOMS[clamp(ZOOMS.indexOf(view.zoom) + dir, 0, ZOOMS.length - 1)], anchor);
  }

  function keepInView(s) {   // when zoomed in, re-centre on a star that's near or past the edge
    if (view.zoom === 1 || depth) return;
    const [x, y] = toCanvas(home[starIndex.get(s)]);
    if (x < 16 || y < 16 || x > MW - 16 || y > MH - 16) {
      [view.cx, view.cy] = home[starIndex.get(s)];
      renderBase();
    }
  }

  const spotIdx = STARS.map((s, i) => (s[COL.spot] ? i : -1)).filter(i => i >= 0);
  let selected = null, hovered = null;

  function drawMap(t) {
    mctx.fillStyle = '#070b1a';   // never rely on the cached layer alone (see refreshLayers)
    mctx.fillRect(0, 0, MW, MH);
    mctx.drawImage(base, 0, 0);
    const spot = view.zoom >= 4 ? 3 : 2;
    spotIdx.forEach((i, k) => {
      const on = REDUCED_MOTION || Math.sin(t / 400 + k * 1.7) > -0.6;
      mctx.fillStyle = on ? MAP_COLORS.spot : MAP_COLORS.spotDim;
      mctx.fillRect(screen[i][0] - 1, screen[i][1] - 1, spot, spot);
    });
    drawKeplerOnMap(t);
    drawGazeWave(t);
    for (const [s, color] of [[hovered, '#9aa6d6'], [selected, '#ffd34d']]) {
      if (!s) continue;
      const [x, y] = screen[starIndex.get(s)];
      mctx.fillStyle = color;
      for (const [dx, dy] of [[-4, 0], [-3, 0], [3, 0], [4, 0], [0, -4], [0, -3], [0, 3], [0, 4]]) {
        mctx.fillRect(x + dx, y + dy, 1, 1);
      }
    }
    drawSkyEvent(t);   // a passing comet, asteroid or saucer (05-sky-events.js)
  }

  function canvasPoint(evt) {
    const r = map.getBoundingClientRect();
    return [(evt.clientX - r.left) * MW / r.width, (evt.clientY - r.top) * MH / r.height];
  }

  function starAt(evt) {
    const [x, y] = canvasPoint(evt);
    let best = null, bestD = 4.5 * 4.5;   // pick radius in canvas pixels
    STARS.forEach((s, i) => {
      // Spotlight, then drawn systems win ties so they're easy to hit.
      const d = (screen[i][0] - x) ** 2 + (screen[i][1] - y) ** 2 - (s[COL.spot] ? 6 : s[COL.drawn] ? 2 : 0);
      if (d < bestD) { bestD = d; best = s; }
    });
    return best;
  }

  // Arrow keys: jump to the nearest star in that direction (in sky coordinates, any zoom).
  function neighbour(from, dx, dy) {
    const [x0, y0] = from ? home[starIndex.get(from)] : toMap(MW / 2, MH / 2);
    let best = null, bestCost = Infinity;
    STARS.forEach((s, i) => {
      if (s === from) return;
      const vx = home[i][0] - x0, vy = home[i][1] - y0;
      const along = vx * dx + vy * dy;
      if (along <= 0) return;
      const cost = along + 2 * Math.abs(vx * dy - vy * dx);
      if (cost < bestCost) { bestCost = cost; best = s; }
    });
    return best;
  }

  const hoverLine = document.getElementById('hover');
  const HOVER_HINT = hoverLine.textContent;
  let drag = null;   // {x, y, cx, cy, moved} while a pointer is down on the map
  const DRAG_PX = 5;   // a press that moves this far is a drag, not a click (the click sound, 49b-trophies.js, agrees)

  map.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, moved: false };
    map.setPointerCapture(e.pointerId);
  });
  map.addEventListener('pointermove', e => {
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_PX) return;
      drag.moved = true;
      if (view.zoom > 1) {
        const r = map.getBoundingClientRect();
        view.cx = drag.cx - (e.clientX - drag.x) * MW / r.width / view.zoom;
        view.cy = drag.cy - (e.clientY - drag.y) * MH / r.height / view.zoom;
        renderBase();
      }
      return;
    }
    if (skyEventAt(...canvasPoint(e))) {
      map.classList.add('on-kepler');   // the pointing-hand cursor
      hoverLine.textContent = `▸ ${skyEvent.kind === 'ufo' ? 'What is that?!' : `A ${skyEvent.kind} is passing!`} Click to catch it`;
      return;
    }
    const onKepler = overKepler(e);
    map.classList.toggle('on-kepler', onKepler);
    hovered = onKepler ? null : starAt(e);
    hoverLine.textContent = onKepler ? '▸ The Kepler space telescope · click for its story'
      : hovered ? `▸ ${label(hovered)}` : HOVER_HINT;
    prefetch(hovered);   // details are usually loaded before the click
  });
  map.addEventListener('pointerup', e => {
    const wasDrag = drag && drag.moved;
    drag = null;
    if (wasDrag) return;
    if (catchSkyEvent(...canvasPoint(e))) return;
    if (overKepler(e)) { input.value = 'Kepler'; lookup('Kepler'); revealPick(); return; }
    const s = starAt(e);
    if (s) { session.hops = 0; select(s); revealPick(); }
  });
  map.addEventListener('pointercancel', () => { drag = null; });
  map.addEventListener('pointerleave', () => { hovered = null; map.classList.remove('on-kepler'); hoverLine.textContent = HOVER_HINT; });
  map.addEventListener('wheel', e => {
    const dir = e.deltaY < 0 ? 1 : -1;
    if (dir < 0 && view.zoom === 1) return;   // fully zoomed out: let the page scroll
    e.preventDefault();
    stepZoom(dir, canvasPoint(e));
  }, { passive: false });
  map.addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') { e.preventDefault(); stepZoom(1); return; }
    if (e.key === '-' || e.key === '_') { e.preventDefault(); stepZoom(-1); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const s = neighbour(selected, ...dir);
    if (s) { select(s); arrowHop(); hoverLine.textContent = `▸ ${label(s)}`; }
  });
  document.getElementById('zoom-in').addEventListener('click', () => stepZoom(1));
  const ccdButton = document.getElementById('ccd'), depthButton = document.getElementById('depth');
  ccdButton.addEventListener('click', () => {
    showCcd = !showCcd;
    achieve('chips');
    ccdButton.setAttribute('aria-pressed', String(showCcd));
    renderBase();
  });
  depthButton.addEventListener('click', () => {
    depth = !depth;
    if (depth) achieve('depth');
    if (depth) { view.zoom = 1; view.cx = MW / 2; view.cy = MH / 2; }
    depthButton.setAttribute('aria-pressed', String(depth));
    for (const id of ['zoom-in', 'zoom-out']) document.getElementById(id).disabled = depth;
    map.closest('.panel').querySelector('h2').textContent = depth ? 'SIDE VIEW FROM EARTH' : 'THE KEPLER FIELD';
    renderBase();
  });
  document.getElementById('zoom-out').addEventListener('click', () => stepZoom(-1));

  function label(s) {
    const koi = s[COL.koi] != null && !s[COL.name].startsWith('KOI') ? ` · KOI-${s[COL.koi]}` : '';
    const state = s[COL.drawn] ? '' : ' · unconfirmed';
    const far = s[COL.dist] != null ? ` · ${fmt(s[COL.dist] * LY_PER_PC)} ly` : '';
    const kois = s[COL.kois] ? `${s[COL.kois]} KOI${s[COL.kois] > 1 ? 's' : ''}` : 'found outside the KOI list';
    const suns = TAGS.twosuns && s[COL.tags] & TAGS.twosuns ? ' · two suns ☀☀' : '';
    return `${s[COL.name]}${koi} · ${kois}${suns}${s[COL.spot] ? ' ★' : ''}${state}${far}`;
  }

  // ---------------------------------------------------------------- system view
  const sys = document.getElementById('system');
  const sctx = sys.getContext('2d');
  const STRIP = 22;   // light-curve strip along the bottom
  const SW = sys.width, SH = sys.height, CX = SW / 2, CY = Math.round((SH - STRIP) / 2);
  const TILT_SKY = 0.42, TILT_KEPLER = 0.05;   // orbit tilt on screen; Kepler saw these systems almost edge-on
  let TILT = TILT_SKY;
  const AU_PER_RSUN = 0.00465047, AU_PER_REARTH = 4.2635e-5;
  let scene = null;

  // The view of a system: 'overview' spaces orbits on a log scale so every planet shows;
  // 'true' uses real distances (and real sizes, once zoomed in far enough).
  const sview = { mode: 'overview', zoom: 1, panX: 0, panY: 0 };
  const SVIEW_ZOOM = { overview: [0.1, 16], true: [0.002, 20000] };

  // Deterministic "random" so a system always starts in the same pose.
  function hash(str) {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    // Final mix, so names that differ only in the last character ("K00351.01"/".02") spread out.
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // '#rrggbb' scaled towards black (f < 1) or white (f > 1), as a CSS colour.
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = v => Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1));
    return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  }

  // A 3×5 pixel font for the few labels drawn on the canvas (crisp at any page size).
  const GLYPHS = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
    4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001',
    8: '111101111101111', 9: '111101111001111', '.': '000000000000010', ' ': '000000000000000',
    A: '010101111101101', U: '101101101101111', E: '111100111100111', R: '110101110101101',
    T: '111010010010010', H: '101101111101101', K: '101101110101101', M: '101111111101101',
    N: '110101101101101', C: '011100100100011', O: '010101101101010', F: '111100110100100',
    I: '111010010010111', D: '110101101101110', B: '110101110101110', G: '011100101101011',
    J: '001001001101010', L: '100100100100111', P: '110101110100100', Q: '010101101110011',
    S: '011100010001110', V: '101101101101010', W: '101101111111101', Y: '101101010010010',
    X: '101101010101101', Z: '111001010100111', '?': '111001011000010', '%': '101001010100101', ':': '000010000010000', ',': '000000000010100', '-': '000000111000000', '/': '001001010100100',
  };
  function pixelText(ctx, text, x, y, color) {
    ctx.fillStyle = color;
    [...text].forEach((ch, i) => {
      const g = GLYPHS[ch] || GLYPHS[' '];
      for (let k = 0; k < 15; k++) if (g[k] === '1') ctx.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
    });
  }
  const textWidth = text => text.length * 4 - 1;

  // Approximate habitable zone (AU) from the star's luminosity: L = R² (T / 5772 K)⁴,
  // edges where the planet gets 1.1× and 0.36× Earth's sunlight (roughly Kopparapu et al. 2013).
  function habitableZone(detail) {
    if (detail.teff == null || detail.srad == null) return null;
    const lum = detail.srad ** 2 * (detail.teff / 5772) ** 4;
    return [Math.sqrt(lum / 1.1), Math.sqrt(lum / 0.36)];
  }

  // Planet look from size and temperature (the pixel art is a guess at the type, not a measurement).
  function planetLook(p) {
    if (p.radius != null && p.radius >= 6) return 'giant';      // banded gas giant
    if (p.teq != null && p.teq >= 1500) return 'molten';         // lava glints
    if (p.teq != null && p.teq < 180 && (p.radius ?? 1) < 2.5) return 'icy';   // polar caps
    return 'plain';
  }

  // Position on a (possibly eccentric) orbit at mean anomaly m: Kepler's equation, star at a focus.
  function orbitPoint(p, m) {
    let E = m;
    for (let k = 0; k < 6 && p.e; k++) E -= (E - p.e * Math.sin(E) - m) / (1 - p.e * Math.cos(E));
    const x = p.rx * (Math.cos(E) - p.e), y = p.rx * Math.sqrt(1 - p.e * p.e) * Math.sin(E);
    return [x * p.cosw - y * p.sinw, x * p.sinw + y * p.cosw];   // star-centred, before tilting
  }

  // System data in real units, plus the overview's log-scale radii (zoom 1). The view turns these
  // into pixels in layout().
  function buildScene(detail) {
    const spriteR = Math.max(3, Math.min(12, Math.round(3 + (detail.srad ?? 1) * 4)));
    const rMin = spriteR + 7, rMax = CX - 8;
    const toR = a => rMin + (Math.log(a) - lo) / (hi - lo) * (rMax - rMin);
    const logA = detail.planets.map(p => Math.log(p.sma));
    let lo = Math.min(...logA), hi = Math.max(...logA);
    const minSpan = 1.6;   // single planets / tight systems: don't stretch tiny ratios across the canvas
    if (hi - lo < minSpan) { const mid = (lo + hi) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; }
    let radii = detail.planets.map(p => toR(p.sma));
    for (let i = 1; i < radii.length; i++) radii[i] = Math.max(radii[i], radii[i - 1] + 5);   // keep orbits apart
    const squeeze = radii.length ? Math.min(1, (rMax - rMin) / (radii[radii.length - 1] - rMin || 1)) : 1;
    const logR = a => rMin + (toR(a) - rMin) * squeeze;
    radii = radii.map(r => rMin + (r - rMin) * squeeze);
    const hz = habitableZone(detail);
    const planets = detail.planets.map((p, i) => {
      const w = hash(p.koi + 'w') * 2 * Math.PI;   // orbit orientation: not in the data, so fixed per planet
      const color = planetColor(p.teq);
      return {
        a: p.sma, ecc: p.ecc ?? 0, logR: radii[i], radius: p.radius,
        cosw: Math.cos(w), sinw: Math.sin(w),
        sprite: p.sprite ?? planetSize(p.radius),
        locked: (p.period ?? Infinity) < 10 && (p.teq ?? 0) >= 700,   // tidally locked: one hot face to its star
        art: p.art,
        look: planetLook(p),
        pal: [shade(color, 0.45), color, shade(color, 1.45), shade(color, 0.75)],   // shadow, base, lit, band
        kind: p.status,
        speed: (2 * Math.PI) / (1.5 * Math.sqrt(p.period ?? 10)),   // radians per second
        phase: hash(p.koi) * 2 * Math.PI,
        seed: p.koi,
        name: p.name,   // for the hover label (49c-ui.js)
      };
    });
    const reach = Math.max(...planets.map(p => p.a * (1 + p.ecc)));
    const belts = (detail.belts || []).map(belt => ({
      color: belt.color,
      dots: Array.from({ length: belt.n }, (_, k) => {
        const a = belt.a0 + hash(`${belt.name}a${k}`) * (belt.a1 - belt.a0);
        return { a, phase: hash(`${belt.name}p${k}`) * 2 * Math.PI,
                 speed: (2 * Math.PI) / (1.5 * Math.sqrt(365.25 * a ** 1.5)) };
      }),
    }));
    return {
      belts, logR, teff: detail.teff, logg: detail.logg, seed: String(detail.kepid ?? 'sun'),
      spriteR, srad: detail.srad ?? 1,
      starColor: starColor(detail.teff),
      companion: (detail.nstars ?? 1) > 1 && !detail.cb,
      binary: Boolean(detail.cb),   // planets circling both stars of a binary
      hzAU: hz, hzLog: hz && hz.map(logR), earthLog: logR(1), home: Boolean(detail.home),
      pxPerAU: rMax / reach,   // true scale at zoom 1: the farthest planet just fits
      curve: [],
      planets,
    };
  }

  // Overview sprites grow gently when zoomed in (up to 3x), so detail shows up close.
  const grow = z => Math.min(3, Math.max(1, Math.sqrt(z)));

  // Pixel positions and sizes for the current view.
  function layout() {
    const sc = scene, z = sview.zoom, truth = sview.mode === 'true';
    const px = sc.pxPerAU * z;   // true scale: pixels per AU
    sc.cx = CX + sview.panX; sc.cy = CY + sview.panY;
    if (truth) {
      sc.starTrue = sc.srad * AU_PER_RSUN * px;
      sc.starR = Math.max(2, Math.min(4000, sc.starTrue));
      sc.hz = sc.hzAU && sc.hzAU.map(a => a * px);
      sc.earth = px;
    } else {
      sc.starR = Math.round(sc.spriteR * grow(z));
      sc.hz = sc.hzLog && sc.hzLog.map(r => r * z);
      sc.earth = sc.earthLog * z;
    }
    for (const belt of sc.belts) for (const d of belt.dots) d.rx = truth ? d.a * px : sc.logR(d.a) * z;
    for (const p of sc.planets) {
      p.rx = truth ? p.a * px : p.logR * z;
      const trueSize = (p.radius ?? 1) * AU_PER_REARTH * px;
      p.size = truth ? Math.min(40, Math.max(p.sprite, Math.round(trueSize))) : Math.min(12, Math.round(p.sprite * grow(z)));
      // overview: the closest pass lands where the real one would on the log scale (else Pluto's
      // would reach Jupiter) and stays off the star sprite; true scale: real eccentricity
      const logE = p.ecc ? clamp(1 - sc.logR(p.a * (1 - p.ecc)) / sc.logR(p.a), 0, p.ecc) : 0;
      p.e = truth ? p.ecc : Math.min(logE, Math.max(0, 1 - (sc.starR + 4) / p.rx));
    }
    sc.layer = staticLayer(sc);
    document.getElementById('sys-hint').textContent = !truth
      ? 'Overview: orbits spaced out (log scale) so every planet shows. Scroll to zoom, drag to move.'
      : sc.starTrue < sc.spriteR
        ? 'True scale: real distances. The star and planets are drawn bigger than life; zoom in to reach their real size.'
        : 'True scale: real distances and real sizes.';
    const level = document.getElementById('sys-level');
    level.textContent = z >= 10 ? `${Math.round(z)}×` : `${+z.toFixed(2)}×`;
    rememberView();
  }

  // Everything that doesn't move, drawn once per view: speckle, habitable zone, orbits, scale.
  function staticLayer(sc) {
    const layer = document.createElement('canvas');
    layer.width = SW; layer.height = SH;
    const c = layer.getContext('2d');
    const H = SH - STRIP, cx = sc.cx, cy = sc.cy;
    c.fillStyle = '#070b1a';
    c.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 70; k++) {
      c.fillStyle = k % 7 === 0 ? '#4a5590' : k % 3 === 0 ? '#2e3768' : '#1e2550';
      c.fillRect(Math.floor(hash('bg' + k) * SW), Math.floor(hash('y' + k) * H), 1, 1);
    }
    if (sc.hz) {   // green band between the two edges, hatched so orbits stay readable
      const [h0, h1] = sc.hz;
      c.fillStyle = '#1a5a3a';
      for (let y = 0; y < H; y++) {
        for (let x = (2 * y) % 5; x < SW; x += 5) {
          const rho = Math.hypot(x - cx, (y - cy) / TILT);
          if (rho > h0 && rho < h1 && rho > sc.starR + 3) c.fillRect(x, y, 1, 1);
        }
      }
    }
    // Is a ring of radius r around the star on screen at all? (skip rings far off-canvas)
    const far = Math.max(...[[0, 0], [SW, 0], [0, H], [SW, H]].map(([x, y]) => Math.hypot(x - cx, (y - cy) / TILT)));
    const near = Math.hypot(Math.max(0, -cx, cx - SW), Math.max(0, -cy, cy - H) / TILT);
    const visible = (inner, outer) => outer >= near && inner <= far;
    const ring = (r, e, cosw, sinw, color, step) => {
      const n = Math.min(6000, Math.round(r * 2.4));
      c.fillStyle = color;
      for (let k = 0; k < n; k += step) {
        const [X, Y] = orbitPoint({ rx: r, e, cosw, sinw }, (k / n) * 2 * Math.PI);
        const x = Math.round(cx + X), y = Math.round(cy + Y * TILT);
        if (y < H) c.fillRect(x, y, 1, 1);
      }
    };
    if (!sc.home && visible(sc.earth, sc.earth) && sc.earth > sc.starR + 4) {   // Earth's orbit, for scale
      ring(sc.earth, 0, 1, 0, '#4f5d80', 2);
      if (TILT === TILT_KEPLER) {   // flat ring: label its right end, off the star
        const lx = Math.round(cx + sc.earth + 3);
        if (lx < SW - 20 && cy > 4) pixelText(c, 'EARTH', lx, Math.round(cy) - 2, '#7f8fb0');
      } else {
        const ly = Math.round(cy - sc.earth * TILT) - 7;
        if (ly > 1 && cx > 10 && cx < SW - 10) pixelText(c, 'EARTH', Math.round(cx - 9), ly, '#7f8fb0');
      }
    }
    for (const p of sc.planets) {   // dotted orbits, sparser for candidates and other-method planets
      if (!visible(p.rx * (1 - p.e), p.rx * (1 + p.e))) continue;
      const confirmed = p.kind === 'confirmed';
      ring(p.rx, p.e, p.cosw, p.sinw, confirmed ? '#3a4888' : '#2c3770', confirmed ? 2 : 3);
    }
    if (sview.mode === 'true') {   // scale bar: a round number of AU, 20-60 px long
      const px = sc.pxPerAU * sview.zoom;
      const nice = [1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
      const au = nice.find(v => v * px >= 20) ?? 50;
      const len = Math.round(au * px), x0 = 4, y0 = H - 5;
      c.fillStyle = '#9aa6d6';
      c.fillRect(x0, y0, len, 1); c.fillRect(x0, y0 - 2, 1, 3); c.fillRect(x0 + len - 1, y0 - 2, 1, 3);
      const km = Number((au * 149597871).toPrecision(2));
      pixelText(c, au >= 0.01 ? `${au} AU` : `${km} KM`, x0 + len + 3, y0 - 4, '#9aa6d6');
    }
    // light-curve strip: frame and the "full brightness" line
    c.fillStyle = '#0b1230';
    c.fillRect(0, H, SW, STRIP);
    c.fillStyle = '#1e2a5a';
    c.fillRect(0, H, SW, 1);
    for (let x = 4; x < SW - 4; x += 3) c.fillRect(x, H + 4, 1, 1);
    return layer;
  }

  function disc(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    const top = Math.max(-r, -cy - 1), bottom = Math.min(r, SH - STRIP - cy);
    for (let dy = Math.ceil(top); dy <= bottom; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), 2 * w + 1, 1);
    }
  }

  function diamond(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let dy = -r - 1; dy <= r + 1; dy++) {
      const w = r + 1 - Math.abs(dy);
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), 2 * w + 1, 1);
    }
  }

  function hollow(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    const n = Math.max(12, Math.round(r * 6));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI;
      ctx.fillRect(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)), 1, 1);
    }
  }

  // A lit sphere in three tones: (lx, ly) points from the planet towards its star.
  function shadedPlanet(ctx, x, y, p, lx, ly) {
    const r = p.size, x0 = Math.round(x), y0 = Math.round(y);
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      for (let dx = -w; dx <= w; dx++) {
        const lit = (dx * lx + dy * ly) / (r + 0.5);
        let tone = lit > 0.3 ? 2 : lit < -0.35 ? 0 : 1;
        if (p.look === 'giant' && tone === 1 && ((Math.floor((dy + r) * 3 / r) % 2) === 1)) tone = 3;   // cloud bands
        let color = p.pal[tone];
        if (p.look === 'icy' && Math.abs(dy) >= r - Math.floor(r / 4)) color = tone ? '#f2f8ff' : '#9fb0c8';   // polar caps
        if (p.look === 'molten' && tone !== 0 && hash(`${p.seed}${dx},${dy}`) < 0.18) color = '#ffe08a';   // lava
        ctx.fillStyle = color;
        ctx.fillRect(x0 + dx, y0 + dy, 1, 1);
      }
    }
    if (p.locked && r >= 2) {   // the point right under its star: always day there
      ctx.fillStyle = '#fff1c4';
      ctx.fillRect(x0 + Math.round(lx * r * 0.5), y0 + Math.round(ly * r * 0.5), 1, 1);
    }
  }

  // The star: dithered glow, limb darkening (edge darker than the middle), a slow sparkle.
  // Two stars orbiting each other, with the planets circling both ("Tatooine"). NASA's table describes the
  // main star; the second one's size and colour are illustrative. When one passes in front of the other the
  // light dips: that is how Kepler found these systems. Returns the brightness left (1 = no eclipse).
  function drawBinary(t, dim) {
    const sc = scene, keep = { cx: sc.cx, cy: sc.cy, starR: sc.starR, starColor: sc.starColor, teff: sc.teff };
    const a = (REDUCED_MOTION ? 1 : t) * 0.9, sep = Math.max(7, keep.starR * 1.8);
    const teffB = (keep.teff ?? 5000) * 0.72;
    const A = { x: keep.cx - 0.36 * sep * Math.cos(a), y: keep.cy - 0.36 * sep * TILT * Math.sin(a),
                r: Math.max(2, Math.round(keep.starR * 0.8)), c: keep.starColor, teff: keep.teff, z: -Math.sin(a), light: 0.75 };
    const B = { x: keep.cx + 0.64 * sep * Math.cos(a), y: keep.cy + 0.64 * sep * TILT * Math.sin(a),
                r: Math.max(2, Math.round(keep.starR * 0.55)), c: starColor(teffB), teff: teffB, z: Math.sin(a), light: 0.25 };
    const [back, front] = [A, B].sort((p, q) => p.z - q.z);
    for (const s of [back, front]) {
      Object.assign(sc, { cx: Math.round(s.x), cy: Math.round(s.y), starR: s.r, starColor: s.c, teff: s.teff });
      drawStar(t, dim);
    }
    Object.assign(sc, keep);
    const gap = Math.hypot(back.x - front.x, (back.y - front.y) / Math.max(TILT, 0.05));
    const covered = Math.max(0, Math.min(1, (back.r + front.r - gap) / (2 * back.r)));
    return 1 - 0.6 * covered * back.light;
  }

  function drawStar(t, dim) {
    const r = Math.round(scene.starR), c = scene.starColor, cx = scene.cx, cy = scene.cy;
    if (cx + r < -4 || cx - r > SW + 4 || cy + r < -4 || cy - r > SH - STRIP + 4) return;
    // Star types: red dwarfs are spotty and flare now and then; giants and hot stars glow wider.
    const cool = scene.teff != null && scene.teff < 3900;
    const wide = (scene.logg != null && scene.logg < 3.5) || (scene.teff != null && scene.teff >= 6500);
    const halo = wide ? 5.2 : 3.2;
    if (r <= 40) {
      sctx.fillStyle = shade(c, 0.35 * dim);
      for (let dy = -r - 6; dy <= r + 6; dy++) {
        for (let dx = -r - 6; dx <= r + 6; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > r + 0.5 && d < r + halo && ((dx + dy) & 1) === 0) sctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
    disc(sctx, cx, cy, r, shade(c, 0.78 * dim));
    disc(sctx, cx, cy, Math.max(1, r - 1 - Math.floor(r / 12)), shade(c, dim));
    disc(sctx, cx - 1, cy - 1, Math.max(1, Math.round(r * 0.45)), shade(c, 1.35 * dim));
    if (cool && r >= 4) {   // starspots, slowly turning with the star
      sctx.fillStyle = shade(c, 0.5 * dim);
      for (let k = 0; k < 3; k++) {
        const a = hash(scene.seed + 's' + k) * 2 * Math.PI + t * 0.15, rho = (0.2 + 0.5 * hash(scene.seed + 'r' + k)) * r;
        if (Math.cos(a) > -0.2) sctx.fillRect(Math.round(cx + rho * Math.sin(a)), Math.round(cy + rho * (hash(scene.seed + 'y' + k) - 0.5)), 2, 1);
      }
      if (((t + hash(scene.seed) * 23) % 23) < 0.7) {   // a flare: a brief bright arc on the edge
        sctx.fillStyle = '#ffffff';
        for (let k = -3; k <= 3; k++) sctx.fillRect(Math.round(cx + k), Math.round(cy - r - 1 - (k * k < 4 ? 1 : 0)), 1, 1);
        if (!REDUCED_MOTION) achieve('flare');   // caught it (48-gallery.js)
      }
    }
    if (r > 40) return;
    const len = REDUCED_MOTION ? 2 : 2 + Math.round(1.5 + 1.5 * Math.sin(t * 1.3));
    sctx.fillStyle = shade(c, 1.2 * dim);
    for (let k = 1; k <= len; k++) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sctx.fillRect(cx + dx * (r + 1 + k), cy + dy * (r + 1 + k), 1, 1);
    }
  }

  // Brightness Kepler would record: a planet passing in front of the star (seen edge-on, as from
  // Earth) blocks light in proportion to its area. Depths are exaggerated unless sizes are true.
  function transitDepth(b) {
    const r = scene.starR, s = b.p.size + 0.5;
    if (b.behind || Math.abs(b.X) > r + s) return 0;
    const cover = Math.min(1, (r + s - Math.abs(b.X)) / (2 * s));   // ingress / egress
    return Math.min(1, (s / r) ** 2) * cover;
  }

  let lastSample = 0;
  function drawCurve(seconds, flux) {
    const curve = scene.curve, width = SW - 8;
    if (!REDUCED_MOTION && seconds - lastSample > 0.05) {
      curve.push(flux);
      if (curve.length > width) curve.shift();
      lastSample = seconds;
    }
    const top = SH - STRIP + 4;
    sctx.fillStyle = '#6fe39a';
    curve.forEach((f, i) => sctx.fillRect(4 + width - curve.length + i, top + Math.min(STRIP - 7, Math.round((1 - f) * 40)), 1, 1));
  }

  // Nothing picked yet, or a search found nothing: an astronaut tumbling slowly on a loose tether, LOST IN ORBIT
  // (docs/plans/WORLDS_MOONS_AND_SCREENS.md; the sprite is the UNIVERSE view's, 56-universe.js).
  function drawLostInOrbit(seconds) {
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 60; k++) {
      sctx.fillStyle = k % 6 ? '#1e2550' : '#4a5590';
      sctx.fillRect(Math.floor(hash('lo' + k) * SW), Math.floor(hash('lp' + k) * SH), 1, 1);
    }
    const t = REDUCED_MOTION ? 0 : seconds;
    const cx = SW / 2 + 10 * Math.sin(t * 0.4), cy = SH / 2 - 14 + 5 * Math.cos(t * 0.3);
    sctx.fillStyle = '#4a5590';
    for (let k = 0; k < 24; k++) {   // the loose tether, drifting off
      sctx.fillRect(Math.round(cx + 9 + k * 2), Math.round(cy + 8 + Math.sin(k / 3 + t * 1.5) * 3 + k * 0.4), 1, 1);
    }
    drawAstronaut(sctx, cx, cy, t * 0.5);
    const lost = 'LOST IN ORBIT', hint = title.textContent === 'NO SIGNAL' ? 'NO SIGNAL - TRY ANOTHER NAME' : 'PICK A STAR TO BEGIN';
    pixelText(sctx, lost, Math.round((SW - textWidth(lost)) / 2), SH - 34, '#ff9a3c');
    pixelText(sctx, hint, Math.round((SW - textWidth(hint)) / 2), SH - 24, '#9aa6d6');
  }

  function drawSystem(seconds) {
    if (!scene) return drawLostInOrbit(seconds);
    if (scene.mystery) return drawMystery(seconds);
    if (scene.custom) return scene.custom(seconds);
    sctx.fillStyle = '#070b1a';   // a blank (discarded) layer must not leave trails behind
    sctx.fillRect(0, 0, SW, SH);
    sctx.drawImage(scene.layer, 0, 0);
    const t = REDUCED_MOTION || scene.frozen ? 0 : seconds;   // frozen: planets stay where they were on one date
    for (let k = 0; k < 6; k++) {   // a few background stars twinkle
      if (Math.sin(t * (0.7 + k * 0.23) + k * 2.1) > 0.6) {
        sctx.fillStyle = '#c8d0ff';
        sctx.fillRect(Math.floor(hash('tw' + k) * SW), Math.floor(hash('tv' + k) * (SH - STRIP)), 1, 1);
      }
    }
    if (scene.companion) {   // another star in the system (true distance unknown here): top right
      disc(sctx, SW - 14, 12, 2, '#ffd9a0');
      sctx.fillStyle = '#ffd9a055';
      sctx.fillRect(SW - 19, 12, 11, 1); sctx.fillRect(SW - 14, 7, 1, 11);
    }

    const { cx, cy } = scene;
    for (const belt of scene.belts) {   // asteroid / Kuiper belts: drifting dots, inner ones faster
      sctx.fillStyle = belt.color;
      for (const d of belt.dots) {
        const a = d.phase + d.speed * t;
        const x = Math.round(cx + d.rx * Math.cos(a)), y = Math.round(cy + d.rx * TILT * Math.sin(a));
        if (x >= 0 && x < SW && y >= 0 && y < SH - STRIP) sctx.fillRect(x, y, 1, 1);
      }
    }
    const bodies = scene.planets.map(p => {
      const [X, Y] = orbitPoint(p, p.phase + p.speed * t);
      return { p, X, x: cx + X, y: cy + Y * TILT, behind: Y < 0 };
    });
    scene.hits = bodies.map(b => ({ x: b.x, y: b.y, r: b.p.size, name: b.p.name, radius: b.p.radius }));
    let flux = 1;
    for (const b of bodies) { b.depth = transitDepth(b); flux -= b.depth; }
    flux = Math.max(0, flux);

    const H = SH - STRIP;
    const drawPlanet = b => {
      const s = b.p.size;
      if (b.x + s < 0 || b.x - s > SW || b.y + s < 0 || b.y - s > H) return;
      const dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy) || 1;
      if (b.p.art) solarPlanet(sctx, b.x, b.y, b.p, dx / d, dy / d, t);
      else if (b.p.kind === 'candidate') hollow(sctx, b.x, b.y, s + 0.5, b.p.pal[1]);
      else if (b.p.kind === 'other') diamond(sctx, b.x, b.y, s, b.p.pal[1]);
      else shadedPlanet(sctx, b.x, b.y, b.p, dx / d, dy / d);
      if (EXOMOONS[b.p.name]) drawCandidateMoon(sctx, b.x, b.y, s, t);   // 30d-water-moons.js: debated, so faint and dashed
      if (b.depth > 0) {   // transiting: a white tick above the planet
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(Math.round(b.x), Math.round(b.y) - s - 3, 1, 2);
      }
    };
    if (scene.ghost) sctx.globalAlpha = 0.55 + 0.2 * Math.sin(t * 1.5);   // unconfirmed: faint, flickering
    bodies.filter(b => b.behind).forEach(drawPlanet);
    sctx.globalAlpha = 1;
    if (scene.binary) flux *= drawBinary(t, 0.75 + 0.25 * flux);
    else drawStar(t, 0.75 + 0.25 * flux);
    if (scene.ghost) sctx.globalAlpha = 0.55 + 0.2 * Math.sin(t * 1.5);
    bodies.filter(b => !b.behind).forEach(drawPlanet);
    sctx.globalAlpha = 1;
    if (scene.ghost) pixelText(sctx, 'UNCONFIRMED', 4, 4, '#ffd34d');
    if (scene.overlay) scene.overlay(seconds);
    drawHoverLabel();
    sctx.fillStyle = '#070b1a';   // keep anything big out of the light-curve strip
    sctx.fillRect(0, H + 1, SW, STRIP - 1);
    sctx.drawImage(scene.layer, 0, H + 1, SW, STRIP - 1, 0, H + 1, SW, STRIP - 1);
    drawCurve(seconds, flux);
  }

  // Not drawn yet: a dim star, a slowly turning dashed ring and a blinking question mark.
  const QUESTION = ['01110', '10001', '00001', '00110', '00100', '00000', '00100'];
  function drawMystery(seconds) {
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#28305a';
    for (let k = 0; k < 40; k++) sctx.fillRect(Math.floor(hash('bg' + k) * SW), Math.floor(hash('y' + k) * SH), 1, 1);
    disc(sctx, CX, CY, 6, '#3a4366');
    const a0 = REDUCED_MOTION ? 0 : seconds * 0.6;
    sctx.fillStyle = '#ffd34d';
    for (let k = 0; k < 24; k += 2) {
      const a = a0 + (k / 24) * 2 * Math.PI;
      sctx.fillRect(Math.round(CX + 30 * Math.cos(a)), Math.round(CY + 30 * TILT * Math.sin(a)), 1, 1);
    }
    if (REDUCED_MOTION || Math.sin(seconds * 3) > -0.3) {
      QUESTION.forEach((row, y) => [...row].forEach((bit, x) => {
        if (bit === '1') sctx.fillRect(CX - 2 + x, CY - 22 + y, 1, 1);
      }));
    }
  }

  // ---------------------------------------------------------------- system view controls
  const sysTools = document.getElementById('sys-tools');
  const scaleButton = document.getElementById('sys-scale');
  // A scene with orbits to lay out, zoom and pan (not the "mystery" card or a custom one like the ISS).
  const liveScene = () => Boolean(scene && !scene.mystery && !scene.custom);

  let sceneSince = 0;
  const SYSTEM_LABEL = sys.dataset.label || 'The selected star system, animated.';   // index.html's words (data-label: never rewritten)
  // What a screen reader hears for the picture: the zoom and drag help only for a live star system; any other scene (a
  // page's own drawing, or the card shown when details can't load) says what it shows (`label`), or at least whose page
  // it is. 30-info.js refreshes it whenever the title changes, so a page may set its title before or after setScene.
  function sceneLabel() {
    if (!scene || liveScene()) return SYSTEM_LABEL;
    const name = document.getElementById('sys-title').textContent;   // not 30-info.js's `title`: it may not exist yet
    return scene.label || `${name}: ${scene.custom ? 'an animated' : 'a'} pixel picture; the details are in the text beside it.`;
  }
  function setScene(next) {   // a new system: reset the view, keep the chosen scale mode
    scene = next;
    sys.setAttribute('aria-label', sceneLabel());
    sceneSince = performance.now();   // for the Patient Observer achievement
    Object.assign(sview, { zoom: 1, panX: 0, panY: 0 });
    const live = liveScene();
    sysTools.hidden = !live;
    if (!live) document.getElementById('sys-hint').textContent = '';   // no stale "True scale" hint on cards
    sys.classList.toggle('interactive', live);
    if (live) {
      layout();
      if (pendingView) applyView(pendingView);
    }
    pendingView = null;
  }

  // Back and Forward (NAV-001): a new place (a system, a page) gets its own history entry; the same place with a new
  // zoom, scale or open profile replaces it. fromHash (50-wiring.js) answers Back and Forward.
  let handledHash = null;
  function hashPlace(hash) {
    try { return decodeURIComponent(hash.replace(/^#/, '')).split('?')[0].trim().toLowerCase(); } catch { return hash; }
  }
  function setHash(hash) {
    if (hashPlace(hash) === hashPlace(location.hash)) history.replaceState(null, '', hash);
    else history.pushState(null, '', hash);
    handledHash = location.hash;
  }

  // Shareable views: the URL remembers zoom, true scale, Kepler's view and an open planet profile
  // (#Kepler-90?view=true&zoom=4&planet=Kepler-90 h).
  let pendingView = null, hashTimer = 0;
  function applyView(v) {
    if (v.view === 'true' || v.view === 'overview') {
      sview.mode = v.view;
      scaleButton.setAttribute('aria-pressed', String(sview.mode === 'true'));
    }
    setEdge(v.edge === '1');
    const zoom = Number(v.zoom);
    if (Number.isFinite(zoom) && zoom > 0) sview.zoom = clamp(zoom, ...SVIEW_ZOOM[sview.mode]);
    layout();
    if (v.planet) queueMicrotask(() => openWorldProfile(v.planet, sys));   // #Kepler-186?planet=Kepler-186 f
  }
  function rememberView() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      const name = location.hash.slice(1).split('?')[0];
      if (!name || !liveScene()) return;
      const params = new URLSearchParams();
      if (sview.mode === 'true') params.set('view', 'true');
      if (Math.abs(sview.zoom - 1) > 0.01) params.set('zoom', String(+sview.zoom.toPrecision(3)));
      if (TILT === TILT_KEPLER) params.set('edge', '1');
      if (worldProfileName()) params.set('planet', worldProfileName());   // an open planet profile (30c-planet.js)
      const extra = params.toString();
      history.replaceState(null, '', '#' + name + (extra ? '?' + extra : ''));
      handledHash = location.hash;
    }, 400);
  }

  // Kepler's view: nearly edge-on, so planets visibly cross the star when the light curve dips.
  const edgeButton = document.getElementById('sys-edge');
  function setEdge(on) {
    TILT = on ? TILT_KEPLER : TILT_SKY;
    edgeButton.setAttribute('aria-pressed', String(on));
  }
  edgeButton.addEventListener('click', () => {
    setEdge(TILT !== TILT_KEPLER);
    if (TILT === TILT_KEPLER) achieve('transit');
    if (liveScene()) layout();
  });

  function setSysZoom(zoom, anchor) {   // anchor: canvas point that stays put (default: the star)
    if (!liveScene()) return;
    const [lo, hi] = SVIEW_ZOOM[sview.mode];
    zoom = clamp(zoom, lo, hi);
    const [ax, ay] = anchor || [scene.cx, scene.cy];
    const f = zoom / sview.zoom;
    sview.panX = ax - CX - (ax - CX - sview.panX) * f;
    sview.panY = ay - CY - (ay - CY - sview.panY) * f;
    sview.zoom = zoom;
    layout();
  }

  // Zoom so every orbit and the whole habitable zone fit, centred on the star.
  function fitAll() {
    if (!liveScene()) return;
    Object.assign(sview, { zoom: 1, panX: 0, panY: 0 });
    layout();
    const reach = Math.max(...scene.planets.map(p => p.rx * (1 + p.e)), scene.hz ? scene.hz[1] : 0,
                           ...scene.belts.flatMap(b => b.dots.map(d => d.rx)), scene.reach ? scene.reach() : 0);
    const room = Math.min(CX - 6, (SH - STRIP) / 2 / TILT - 4);
    sview.zoom = clamp(room / reach, ...SVIEW_ZOOM[sview.mode]);
    layout();
  }

  function sysPoint(evt) {
    const r = sys.getBoundingClientRect();
    return [(evt.clientX - r.left) * SW / r.width, (evt.clientY - r.top) * SH / r.height];
  }

  let sysDrag = null, pinch = null, tapStart = null;   // tapStart: where a press began, to tell a tap from a drag
  const touches = new Map();   // pointerId -> [x, y] in canvas pixels, for two-finger pinch zoom
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  const middle = () => { const [a, b] = [...touches.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  sys.addEventListener('pointerdown', e => {
    if (!liveScene()) return;
    touches.set(e.pointerId, sysPoint(e));
    try { sys.setPointerCapture(e.pointerId); } catch { /* pointer already gone: nothing to capture */ }
    if (touches.size === 2) {   // second finger: pinch instead of drag
      sysDrag = null;
      pinch = { dist: spread(), zoom: sview.zoom };
      return;
    }
    sysDrag = { x: e.clientX, y: e.clientY, panX: sview.panX, panY: sview.panY };
    tapStart = [e.clientX, e.clientY];
  });
  sys.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, sysPoint(e));
    if (pinch && touches.size === 2) { setSysZoom(pinch.zoom * spread() / pinch.dist, middle()); return; }
    if (!sysDrag) {   // hovering: name the planet under the pointer
      const hit = planetAt(e);
      if (scene && (hit?.name ?? null) !== (scene.hover ?? null)) { scene.hover = hit?.name ?? null; wake(); }
      return;
    }
    const r = sys.getBoundingClientRect();
    sview.panX = sysDrag.panX + (e.clientX - sysDrag.x) * SW / r.width;
    sview.panY = sysDrag.panY + (e.clientY - sysDrag.y) * SH / r.height;
    layout();
  });
  const endSysDrag = e => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    sysDrag = null;
    rememberView();
  };
  sys.addEventListener('pointerup', endSysDrag);
  sys.addEventListener('click', e => {
    if (scene?.onTap?.(...sysPoint(e))) { wake(); return; }   // things to catch in a scene (the ISS's meteors)
    const still = !tapStart || Math.hypot(e.clientX - tapStart[0], e.clientY - tapStart[1]) < 6;
    const hit = still && planetAt(e);
    if (hit) openWorldProfile(hit.name, sys);   // a planet: its profile (30c-planet.js)
  });
  sys.addEventListener('pointerleave', () => { if (scene) scene.hover = null; });
  sys.addEventListener('pointercancel', endSysDrag);
  sys.addEventListener('dblclick', fitAll);
  sys.addEventListener('wheel', e => {
    if (!liveScene()) return;
    const dir = e.deltaY < 0 ? 1 : -1;
    if (dir < 0 && sview.zoom <= SVIEW_ZOOM[sview.mode][0]) return;   // fully out: let the page scroll
    e.preventDefault();
    setSysZoom(sview.zoom * 1.25 ** dir, sysPoint(e));
  }, { passive: false });
  sys.addEventListener('keydown', e => {
    if (!liveScene()) return;
    const pan = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key];
    if (e.key === '+' || e.key === '=') setSysZoom(sview.zoom * 1.5);
    else if (e.key === '-' || e.key === '_') setSysZoom(sview.zoom / 1.5);
    else if (e.key === '0') fitAll();
    else if (pan) { sview.panX += pan[0]; sview.panY += pan[1]; layout(); }
    else return;
    e.preventDefault();
  });
  document.getElementById('sys-in').addEventListener('click', () => setSysZoom(sview.zoom * 1.5));
  document.getElementById('sys-out').addEventListener('click', () => setSysZoom(sview.zoom / 1.5));
  document.getElementById('sys-fit').addEventListener('click', fitAll);
  scaleButton.addEventListener('click', () => {
    sview.mode = sview.mode === 'true' ? 'overview' : 'true';
    scaleButton.setAttribute('aria-pressed', String(sview.mode === 'true'));
    if (sview.mode === 'true') achieve('scale');
    if (liveScene()) { Object.assign(sview, { zoom: 1, panX: 0, panY: 0 }); layout(); }
  });

  // ---------------------------------------------------------------- info panel
  const title = document.getElementById('sys-title');
  const info = document.getElementById('info');
  // The picture's screen-reader label names the page (sceneLabel, 25-system-controls.js): keep it in step with the title.
  new MutationObserver(() => {   // only when the words change: a live system's label stays as it is
    const label = sceneLabel();
    if (sys.getAttribute('aria-label') !== label) sys.setAttribute('aria-label', label);
  }).observe(title, { childList: true, characterData: true, subtree: true });

  // Every value written with innerHTML goes through esc() or fmt(); the data is our own export,
  // but escaping everything means a bad or tampered data file still can't inject markup.
  function esc(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const fmt = (v, d = 0) => (v == null ? '-' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d }));
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function skyLink(ra, dec) {
    const url = 'https://aladin.cds.unistra.fr/AladinLite/?target=' + encodeURIComponent(`${Number(ra)} ${Number(dec)}`) +
                '&fov=0.08&survey=' + encodeURIComponent('CDS/P/DSS2/color');
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">See the real sky here ↗</a>`;
  }

  // Real photos of the sky around the star, from three surveys (via CDS hips2fits), fetched on
  // demand at 40×40 and shown pixelated: about 1 KB each, nothing stored with the page.
  const SURVEYS = [
    ['DSS2', 'CDS/P/DSS2/color', 'Digitized Sky Survey (visible light, photographic plates)'],
    ['PS1', 'CDS/P/PanSTARRS/DR1/color-z-zg-g', 'Pan-STARRS DR1 (visible light, sharper and deeper)'],
    ['2MASS', 'CDS/P/2MASS/color', '2MASS (infrared: cool stars and dust glow)'],
  ];
  let survey = 0;   // kept while browsing systems
  // Spotlight systems' photos ship with the site (scripts/starmap/make_sky_thumbs.py): no third-party request.
  const LOCAL_SKY = new Set(DATA.spotlight);
  const skySlug = name => name.toLowerCase().replace(/[^a-z0-9-]/g, '_');
  function skyUrl(ra, dec, k, name) {
    if (name && LOCAL_SKY.has(name)) return `sky/${skySlug(name)}_${SURVEYS[k][0].toLowerCase()}.jpg`;
    return 'https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=' + encodeURIComponent(SURVEYS[k][1]) +
           `&width=40&height=40&fov=0.04&projection=TAN&coordsys=icrs&ra=${Number(ra)}&dec=${Number(dec)}&format=jpg`;
  }
  function skyThumb(ra, dec, name = '') {
    const buttons = SURVEYS.map(([name, , about], k) =>
      `<button type="button" data-k="${k}" title="${esc(about)}" aria-pressed="${k === survey}">${esc(name)}</button>`).join('');
    return `<figure class="sky" data-ra="${Number(ra)}" data-dec="${Number(dec)}" data-name="${esc(name)}">
              <img src="${esc(skyUrl(ra, dec, survey, name))}" width="40" height="40" loading="lazy"
                   referrerpolicy="no-referrer" alt="Real sky photo around the star (${esc(SURVEYS[survey][0])})">
              <figcaption>real sky</figcaption><div class="surveys">${buttons}</div></figure>`;
  }

  // Survey buttons swap the photo; it hides if it can't load (offline, service down). Listeners,
  // not inline handlers, so the Content Security Policy can forbid inline scripts.
  function wireSkyThumbs() {
    info.querySelectorAll('.sky').forEach(fig => {
      const img = fig.querySelector('img');
      img.addEventListener('error', () => { fig.hidden = true; });
      fig.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        survey = Number(b.dataset.k);
        img.src = skyUrl(fig.dataset.ra, fig.dataset.dec, survey, fig.dataset.name);
        img.alt = `Real sky photo around the star (${SURVEYS[survey][0]})`;
        fig.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      }));
    });
  }

  // A sentence about the star from its numbers (NASA's tables, Gaia via Berger et al. 2020).
  function starLine(d) {
    const bits = [];
    if (d.spectype) bits.push(`type ${esc(d.spectype)}`);
    bits.push(`${fmt(d.teff)} K`, `${fmt(d.srad, 2)} × Sun's size`);
    if (d.smass != null) bits.push(`${fmt(d.smass, 2)} × Sun's mass`);
    if (d.age != null) bits.push(`~${fmt(d.age, 1)} billion years old`);
    if (d.met != null) bits.push(d.met > 0.1 ? 'metal-rich' : d.met < -0.1 ? 'metal-poor' : 'Sun-like metals');
    if (d.logg != null && d.logg < 3.9) bits.push(d.logg < 3.5 ? 'a giant star' : 'a subgiant (ageing)');
    if (d.dist_pc != null) bits.push(`${fmt(d.dist_pc * LY_PER_PC)} light-years away`);
    if (d.nstars > 1) bits.push(`one of ${fmt(d.nstars)} stars in the system`);
    return bits.join(' · ');
  }

  function nasaLink(host) {
    const url = 'https://exoplanetarchive.ipac.caltech.edu/overview/' + encodeURIComponent(host);
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">NASA overview ↗</a>`;
  }

  function statusText(p) {
    if (p.note) return esc(p.note);
    if (p.status === 'other') return esc(p.method);
    if (p.status === 'candidate' && p.cg != null && modelPick() === 'colossus') {   // the experimental switch (48d-models.js)
      return `candidate · Colossus ${fmt(Math.round(p.cg * 100))}% ${p.cg >= COLOSSUS_THRESHOLD ? 'planet' : '(likely false positive)'} (experimental)`;
    }
    if (p.status === 'candidate' && p.sg != null) {
      return `candidate · Star Gazer ${fmt(Math.round(p.sg * 100))}% ${p.sg_planet ? 'planet' : '(likely false positive)'}`;
    }
    return esc(p.status);
  }

  function planetTable(detail) {
    const rows = detail.planets.map(p => {
      const cls = `${planetClass(p.teq)} ${STATUSES.has(p.status) ? p.status : ''}`;
      const mark = { estimated: '~', 'upper limit': '<', 'lower limit': '>' }[p.mass_kind] || '';
      const mass = p.mass == null ? '-' : mark + fmt(p.mass, 1);
      const tess = p.toi ? ` <abbr class="badge" title="Seen again by NASA's TESS mission as ${esc(p.toi)}">TESS</abbr>` : '';
      const ecc = p.ecc >= 0.1 ? ` <abbr class="badge" title="Oval orbit: eccentricity ${fmt(p.ecc, 2)}">e ${fmt(p.ecc, 2)}</abbr>` : '';
      return `
      <tr>
        <td><button type="button" class="fav" data-fav="${esc(p.name)}" aria-pressed="${p.name === progress.favoriteWorld}"
          title="My favourite world" aria-label="Make ${esc(p.name)} my favourite world">${p.name === progress.favoriteWorld ? '★' : '☆'}</button><span class="dot ${cls}"></span><button type="button" class="linkish" data-profile="${esc(p.name)}" title="Open its profile">${esc(p.name)}</button>${tess}${ecc}${worldStudyBadges(p)}</td>
        <td class="num">${fmt(p.radius, 1)}</td>
        <td class="num">${mass}</td>
        <td class="num">${fmt(p.period, 1)}</td>
        <td class="num">${fmt(p.teq)}</td>
        <td class="num">${p.insol == null ? '-' : fmt(p.insol, p.insol < 0.1 ? 4 : p.insol < 10 ? 2 : 0)}</td>
        <td>${statusText(p)}</td>
        <td class="num">${p.year == null ? '-' : esc(p.year)}</td>
      </tr>`;
    }).join('');
    return `
      <div class="table-wrap"><table>
        <thead><tr><th>Planet</th><th class="num">Size (Earths)</th><th class="num">Mass (Earths)</th>
          <th class="num">Year (days)</th><th class="num">Temp (K)</th><th class="num">Sunlight (vs Earth)</th>
          <th>Status</th><th class="num">Found</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>${insideStarNote(detail)}`;
  }

  // A few catalog entries put a planet's orbit inside its own star (the star's listed size and its surface gravity
  // disagree, so one of them is wrong, or the signal isn't a planet). The drawing keeps the catalog's numbers and says so.
  function insideStarNote(detail) {
    const starAU = (detail.srad || 0) * 0.00465047;   // solar radii to AU
    const inside = detail.planets.filter(p => p.sma != null && starAU && p.sma < starAU);
    if (!inside.length) return '';
    return `<p class="callout">Look closely in TRUE SCALE: the catalog puts ${inside.length === 1 ? 'one orbit' : `${inside.length} orbits`}
      (${inside.map(p => esc(p.name)).join(', ')}) inside the star itself, which is impossible. The listed star size
      (${esc(fmt(detail.srad, 1))} times the Sun's) is probably wrong, or the signal is not a planet; these numbers are
      shown as the catalog gives them.</p>`;
  }

  // Plain-language reasons a candidate might not be a planet (same rules as the export's leaderboard).
  function redFlags(p) {
    const flags = [...(p.flags || [])];
    if (p.snr != null && p.snr < 10) flags.push('weak signal');
    if (p.radius != null && p.radius > 20) flags.push('too big for a planet');
    if (p.nasa != null && p.nasa < 0.5) flags.push("NASA's vetting score is low");
    return flags;
  }

  // One "case file" per candidate: the evidence for and against it being a real planet.
  function caseFiles(detail, system = '') {
    const cands = detail.planets.filter(p => p.status === 'candidate');
    if (!cands.length) return '';
    const pct = v => (v == null ? 'not scored yet' : `${fmt(Math.round(v * 100))}%`);
    const items = cands.map(p => {
      const flags = redFlags(p);
      const good = [];
      if (p.toi) good.push(`seen again by TESS (${esc(p.toi)})`);
      if (p.snr != null && p.snr >= 20) good.push('strong, clear signal');
      return `
        <li><b>${esc(p.name)}</b>: NASA vetting ${pct(p.nasa)} · ${modelScores(p, pct)}${
          p.snr != null ? ` · signal strength ${fmt(p.snr)}` : ''}
          <br>${good.length ? `<span class="pro">✔ ${good.join(' · ')}</span> ` : ''}${
          flags.length ? `<span class="con">✖ ${flags.map(esc).join(' · ')}</span>` : '<span class="pro">no red flags</span>'}${
          callMarkup(p, system)}</li>`;
    }).join('');
    return `<h3 class="facts-title">CASE FILES</h3>${modelSwitchMarkup(detail)}<ul class="facts cases">${items}</ul>`;
  }

  function showSystem(s, detail) {
    systemDetailShown(detail);
    title.textContent = s[COL.name].toUpperCase();
    const count = k => detail.planets.filter(p => p.status === k).length;
    const parts = count('confirmed') ? [plural(count('confirmed'), 'confirmed planet')] : [];
    if (count('candidate')) parts.push(`${plural(count('candidate'), 'candidate')} (hollow)`);
    if (count('other')) parts.push(detail.extra ? `${plural(count('other'), 'confirmed planet')} (◆)` : `${count('other')} more from NASA's planet list (◆)`);
    const methods = [...new Set(detail.planets.map(p => p.method).filter(Boolean))].join(', ');
    const origin = detail.cb ? `<p class="callout">☀☀ <b>Two suns.</b> ${detail.planets.length > 1 ? 'These planets circle' : 'This planet circles'}
        both stars of a binary, like Tatooine. Kepler found ${detail.planets.length > 1 ? 'them' : 'it'} outside its usual list of
        candidates (KOIs), in the light of stars that eclipse each other. The second star in the drawing is
        illustrative.</p>`
      : detail.extra ? `<p class="callout">Found by Kepler outside its usual list of candidates (KOIs), by ${esc(methods || 'other means')}.</p>` : '';
    const timing = methods.includes('eclipse timing') ? `<p class="callout">⏱ <b>Found by eclipse timing.</b> No planet was
        seen crossing a star here: as the planets tug the two stars back and forth, their eclipses come a few seconds early
        or late, and the pattern gives the planets away. Planets found this way are drawn as diamonds (◆).</p>` : '';
    const subdwarf = (detail.teff ?? 0) >= 20000 && (detail.srad ?? 1) < 0.5 ? `<p class="callout">✦ <b>A hot subdwarf.</b>
        This star is the bare, glowing core of an old star that lost its outer layers: about ${esc(fmt(Math.round(detail.teff / 100) * 100))} K,
        ${esc(String(Math.round(detail.teff / 5772)))} times hotter than the Sun, yet only ${esc(String(detail.srad))} times its size.</p>` : '';
    const links = [skyLink(detail.ra, detail.dec), ...(detail.host ? [nasaLink(detail.host)] : [])];
    info.innerHTML = `
      <div class="head">${skyThumb(detail.ra, detail.dec, s[COL.name])}<div>
        <p>Star: ${starLine(detail)}</p>
        <p>${parts.join(' + ')} · ${links.join(' · ')}</p>
      </div></div>
      ${origin}${subdwarf}${timing}
      ${planetTable(detail)}
      ${caseFiles(detail, s[COL.name])}
      <div class="kb-slot"></div>
      <p class="note">click a planet or its name for its profile · ~ mass estimated from size · green band = habitable zone (approx.) · bottom strip = the
        star's brightness as Kepler sees it: it dips when a planet crosses in front (dips exaggerated) ·
        planet looks are a guess from size and temperature · Kepler ID ${esc(detail.kepid)}</p>`;
    wireSkyThumbs();
    wireCalls(info);
    wireModelSwitch(info, () => {   // redraw the page with the other model's scores, keeping the view where it was
      const { zoom, panX, panY } = sview;
      showSystem(s, detail);
      Object.assign(sview, { zoom, panX, panY });
      layout();
    });
    fillKnowledge(s, detail);   // the observatory's notes (30b-knowledge.js)
    worldProfileFor(s[COL.name], detail);   // clicking a planet opens its profile (30c-planet.js)
    setScene(buildScene(detail));
  }

  // Only unscored candidates orbit this star: drawn as ghosts, with their case files.
  function showUnconfirmed(s, detail) {
    achieve('ghost');
    systemDetailShown(detail);
    title.textContent = s[COL.name].toUpperCase();
    const line = SOON[Math.floor(hash(s[COL.name]) * SOON.length)];
    info.innerHTML = `
      <p class="big">✦ ${esc(line.toUpperCase())} ✦</p>
      <div class="head">${skyThumb(detail.ra, detail.dec)}<div>
        <p>Star: ${starLine(detail)}</p>
        <p>${plural(detail.planets.length, 'unconfirmed candidate')}, drawn as ghosts until <button type="button" class="linkish" data-star-gazer>Star Gazer</button> scores them
           and NASA decides · ${skyLink(detail.ra, detail.dec)}</p>
      </div></div>
      ${planetTable(detail)}
      ${caseFiles(detail, s[COL.name])}
      <div class="kb-slot"></div>
      <p class="note">Candidates are signals that look like transits but haven't been confirmed or ruled out ·
        Kepler ID ${esc(detail.kepid)}</p>`;
    wireSkyThumbs();
    wireCalls(info);
    fillKnowledge(s, detail);
    worldProfileFor(s[COL.name], detail);
    const scene = buildScene(detail);
    scene.ghost = true;
    setScene(scene);
  }

  // Details couldn't load (offline): the old "still in the hangar" card, from the index alone.
  function showSoon(s) {
    title.textContent = s[COL.name].toUpperCase();
    info.innerHTML = `
      <p class="big">✦ SOON TO CROSS THE STARS ✦</p>
      <div class="head">${skyThumb(s[COL.ra], s[COL.dec])}
      <p>${esc(label(s))}. This system's details couldn't be loaded right now; check your connection and try again.</p></div>
      <p>${skyLink(s[COL.ra], s[COL.dec])}</p>`;
    wireSkyThumbs();
    setScene({ mystery: true });
  }

  // "Next planets": the candidates most likely to be real (worked out by the export).
  function showLeaderboard() {
    achieve('oracle');
    selected = null;
    ++selectToken;   // a system still loading must not replace the list when it arrives
    title.textContent = 'NEXT PLANETS';
    const pct = v => (v == null ? '-' : `${fmt(Math.round(v * 100))}%`);
    const table = (rows, caption) => !rows.length ? '' : `
      <h3 class="facts-title">${esc(caption)}</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Candidate</th><th>System</th><th class="num">Size (Earths)</th>
          <th class="num">NASA vetting</th><th class="num">Star Gazer</th><th>Your call</th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <td>${esc(r.planet)}</td>
          <td><button type="button" class="linkish" data-name="${esc(r.system)}">${esc(r.system)}</button></td>
          <td class="num">${fmt(r.radius, 1)}</td><td class="num">${pct(r.nasa)}</td><td class="num">${pct(r.sg)}</td>
          <td>${callCell(r)}</td>
        </tr>`).join('')}</tbody>
      </table></div>`;
    info.innerHTML = `
      <p>Unconfirmed candidates most likely to be real planets: NASA's own vetting and Star Gazer agree, and
         nothing in their case file looks wrong (no weak signal, not too big, no NASA warning flags).</p>
      ${table(DATA.leaderboard.top, 'TOP CANDIDATES')}
      ${table(DATA.leaderboard.hz, 'IN THE HABITABLE ZONE')}
      <p class="note">Educational ranking, not a scientific classification. Click a system to open it.</p>`;
    info.querySelectorAll('button[data-name]').forEach(b =>
      b.addEventListener('click', () => { const s = byName.get(b.dataset.name.toLowerCase()); if (s) choose(s); }));
    wireCalls(info);   // call them yourself (48b-predictions.js)
    setScene({ custom: drawPodium });   // a podium of the top three, not an empty drawing (49-ranks.js)
  }

  function showUnknown(query, searched = true) {
    ++selectToken;   // a system still loading must not replace this page when it arrives
    if (searched) noSignal();   // not again on Back or a reload
    title.textContent = 'NO SIGNAL';
    info.innerHTML = `
      <p class="big alert">✖ NO SIGNAL</p>
      <p>Nothing called “${esc(query)}” in the Kepler field.</p>
      <p>Try <b>Kepler-90</b>, <b>KOI-351</b>, a KOI like <b>K00351.01</b> or a Kepler ID like <b>11442793</b>.</p>
      <p><button type="button" class="ghost take-me" data-random>TAKE ME SOMEWHERE</button></p>`;
    setScene(null);
    selected = null;
  }

  // The observatory's notes on each world (OD-001, docs/plans/OBSERVATORY_DEPTH.md): what knowledge/ has computed
  // (why it matters, Star Gazer's notes, Colossus's review, a debate between them, similar worlds), each with the
  // sources it was computed from. data/knowledge/NN.js loads on demand, the same chunk number as the system's details
  // (scripts/knowledge/export_knowledge_web.py). Nothing here is reviewed by a person yet, and the card says so.
  // Each world's dossier also holds its research history from NASA's per-paper records (OD-002 to OD-004,
  // knowledge/generated/history.json): a dated timeline and its measurements, where studies disagree.
  const KNOWLEDGE = new Map();          // planet or candidate name -> its entry
  const KNOWLEDGE_SOURCES = new Map();  // source id -> [name, link]
  const KNOWLEDGE_REFS = new Map();     // paper or catalogue id -> [name, link] (NASA's references)
  const knowledgeLoads = new Map();     // chunk number -> Promise
  let KNOWLEDGE_RETRIEVED = '';         // when the map last read NASA's per-paper table
  window.STARMAP_KNOWLEDGE = (k, body) => {
    for (const [id, src] of Object.entries(body.sources)) KNOWLEDGE_SOURCES.set(id, src);
    for (const [id, ref] of Object.entries(body.refs || {})) KNOWLEDGE_REFS.set(id, ref);
    if (body.retrieved) KNOWLEDGE_RETRIEVED = body.retrieved;
    for (const [name, e] of Object.entries(body.worlds)) KNOWLEDGE.set(name, e);
  };
  function loadKnowledge(k) {
    if (!knowledgeLoads.has(k)) {
      const load = loadScript(`data/knowledge/${String(k).padStart(2, '0')}.js`);
      load.catch(() => knowledgeLoads.delete(k));
      knowledgeLoads.set(k, load);
    }
    return knowledgeLoads.get(k);
  }

  function knowledgeSource(id) {
    const [name, url] = KNOWLEDGE_SOURCES.get(id) || [id, ''];
    return /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : esc(name);
  }

  function knowledgeRef(id) {
    const [name, url] = KNOWLEDGE_REFS.get(id) || [id, ''];
    return /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : esc(name);
  }

  // One dated line per event (the codes are explained in export_knowledge_web.py's story()).
  function knowledgeEvent([kind, date, ref, a, b, uses]) {
    const by = ref ? knowledgeRef(ref) : '';
    const text = {
      d: () => `Discovered: announced by ${by}.`,
      k: () => `In NASA's ${by}, its earliest Kepler candidate table in the archive's records.`,
      m: () => `${by} measured its ${[a && `radius ${esc(a)} x Earth's`, b && `mass ${esc(b)} x Earth's`].filter(Boolean).join(' and ')}.${uses ? ' <b>NASA uses these values today.</b>' : ''}`,
      s: () => `Studied again by ${by} (no new size or mass).`,
      p: () => `Star Gazer's dated prediction: ${a ? 'PLANET' : 'NOT A PLANET'} (${esc(String(b))}%). NASA has not ruled yet.`,
    }[kind];
    return text ? `<li><b>${esc(date)}</b> · ${text()}</li>` : '';
  }

  // Discovery credit, as NASA's archive records it: who found the world, with what, and the paper that announced it.
  // cr = [method, facility, telescope, instrument, 'Space' or 'Ground', paper month, paper ref or null].
  function knowledgeCredit(cr) {
    if (!cr) return '';
    const [method, facility, telescope, instrument, locale, month, paper] = cr;
    const kit = [telescope, instrument].filter(Boolean).map(esc).join(', ');
    const where = locale === 'Space' ? 'from space' : locale === 'Ground' ? 'from the ground' : '';
    const scope = TELESCOPE_BY_FACILITY[facility]   // a telescope in space: its card on the TELESCOPES page (HX-1)
      ? ` <button type="button" class="linkish" data-telescope="${esc(facility)}">about this telescope</button>` : '';
    const found = facility ? `Found by <b>${esc(facility)}</b>${kit ? ` (${kit})` : ''}${where ? `, ${where}` : ''}${scope}` : 'Found';
    const how = method ? ` by the ${esc(String(method).toLowerCase())} method` : '';
    const pub = paper ? ` Announced in ${knowledgeRef(paper)}${month ? ` (${esc(month)})` : ''}.` : '';
    const when = KNOWLEDGE_RETRIEVED ? `, read ${esc(KNOWLEDGE_RETRIEVED)}` : '';
    return `<p><b>DISCOVERY CREDIT.</b> ${found}${how}.${pub} <span class="note">Credit as recorded by the NASA Exoplanet Archive${when}.</span></p>`;
  }

  // Which missions observed the world (OS-6), each only as its own record lists it: Kepler's searched quarters (the KOI
  // table), TESS's sectors and follow-up counts (ExoFOP-TESS), its star in Gaia DR3. Nothing is inferred: a world with
  // no TOI may still have crossed TESS's view, so its absence is not stated.
  function knowledgeObserved(ob) {
    if (!ob) return '';
    const items = [];
    if (ob.kepler) {
      const [first, last, n] = ob.kepler;
      items.push(`<b>KEPLER</b> (NASA): its pipeline searched ${esc(plural(n, 'quarter'))} of data for it, Q${esc(String(first))}
        to Q${esc(String(last))}. Kepler's quarters ran from May 2009 (Q1) to May 2013 (Q17).`);
    }
    if (ob.tess) {
      const [toi, sectors, alerted, ts, spec, img] = ob.tess;
      const seen = sectors.length ? `observed it in ${sectors.length === 1 ? 'sector' : 'sectors'} ${esc(sectors.join(', '))}` : 'listed it';
      const follow = [[ts, 'time-series'], [spec, 'spectroscopy'], [img, 'imaging']].filter(([c]) => c > 0)
        .map(([c, w]) => `${esc(String(c))} ${w}`);
      items.push(`<b>TESS</b> (NASA): ${seen}, as ${esc(toi)}${alerted ? `, alerted ${esc(alerted)}` : ''}.${follow.length
        ? ` Follow-up by telescopes on the ground and in space, as the TESS Follow-up Observing Program lists it: ${follow.join(', ')} observations.`
        : ''}`);
    }
    if (ob.gaia) {
      const [source, ruwe] = ob.gaia;
      items.push(`<b>GAIA</b> (ESA): its star is Gaia DR3 source ${esc(source)}; RUWE ${esc(fmt(ruwe, 2))}, how well a single
        star fits Gaia's measurements of its position.`);
    }
    return items.length ? `<p><b>OBSERVED BY, MISSION BY MISSION.</b></p><ul class="kb-timeline">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
  }

  // The relationship graph (OD-006): the world in the middle, its closest worlds around it, each labelled with what
  // makes it close (overall, size, orbit, warmth, mass, star), and Earth as an anchor with the Earth Similarity Index.
  // SVG built from escaped strings (no style attributes, so the strict CSP holds); nodes open their world.
  const REL_WORDS = { radius: 'size', orbit: 'orbit', temperature: 'warmth', mass: 'mass', star: 'star' };
  function knowledgeGraph(name, e) {
    const why = new Map();
    for (const n of e.like || []) why.set(n, ['overall']);
    for (const [k, n] of Object.entries(e.rel || {})) why.set(n, [...(why.get(n) || []), REL_WORDS[k] || k]);
    why.delete(name);
    const nodes = [...why].slice(0, 10).map(([n, w]) => ({ n, w, world: true }));
    if (!nodes.length) return '';
    if (e.esi != null) nodes.push({ n: 'EARTH', w: [`ESI ${Number(e.esi).toFixed(2)}`], world: false });
    const W = 360, H = 260, cx = W / 2, cy = H / 2 + 4;
    const at = i => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / nodes.length;
      return [Math.round(cx + 128 * Math.cos(a)), Math.round(cy + 96 * Math.sin(a))];
    };
    const lines = nodes.map((p, i) => {
      const [x, y] = at(i);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" class="${p.world ? 'kb-edge' : 'kb-edge kb-earth'}"/>`;
    }).join('');
    const dots = nodes.map((p, i) => {
      const [x, y] = at(i);
      const open = p.world ? ` data-world="${esc(p.n)}" role="button" tabindex="0"` : '';
      return `<g class="${p.world ? 'kb-node' : 'kb-node kb-earth'}" transform="translate(${x} ${y})"${open}>
        <circle r="5"/><text y="-9">${esc(p.n)}</text><text y="17" class="kb-why">${esc(p.w.join(' · '))}</text></g>`;
    }).join('');
    return `<p><b>RELATED WORLDS.</b> The closest worlds by each measure; open one to go there.</p>
      <svg class="kb-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${name} and its closest worlds`)}">
        ${lines}${dots}<g class="kb-center" transform="translate(${cx} ${cy})"><circle r="8"/><text y="-13">${esc(name)}</text></g>
      </svg>`;
  }

  function knowledgeDebate(d) {
    const side = ([call, score]) => `${esc(call.toUpperCase())} (${esc(fmt(Math.round(score * 100)))}%)`;
    const end = d.ruling ? `NASA ruled: ${esc(String(d.ruling).toUpperCase())}.${d.winner ? ` ${esc(d.winner)} called it.` : ''}`
      : 'NASA has not ruled yet: its ruling will settle it, once.';
    return `<p><b>A DEBATE.</b> Star Gazer says ${side(d.sg)}; Colossus says ${side(d.co)}. ${end}</p>`;
  }

  function knowledgeWorld(name, e, open) {
    const why = e.why ? `<p><b>WHY IT MATTERS.</b> ${e.why.map(([c, r]) => `${esc(c)}: ${esc(r)}.`).join(' ')}</p>` : '';
    const sg = e.sg ? `<p><b>STAR GAZER'S NOTES.</b> ${e.sg.map(([, t]) => esc(t)).join(' ')}</p>` : '';
    const co = e.co ? `<p><b>COLOSSUS'S REVIEW.</b> ${esc(e.co)}</p>` : '';
    const like = e.like ? `<p><b>SIMILAR WORLDS.</b> ${e.like.map(n =>
      `<button type="button" class="linkish" data-world="${esc(n)}">${esc(n)}</button>`).join(', ')}</p>` : '';
    const tl = e.tl ? `<p><b>TIMELINE.</b></p><ul class="kb-timeline">${e.tl.map(knowledgeEvent).join('')}</ul>` : '';
    const ms = e.ms ? `<p><b>MEASUREMENTS.</b> ${e.ms.map(([t, ...refs]) =>
      `${esc(t)} (${refs.map(knowledgeRef).join(', ')})`).join(' ')}</p>` : '';
    const story = e.tl && e.tl.some(t => t[0] === 'd') ? `<p class="note">THE STORY: not written yet. Each world's story
        is written by a person from NASA pages and papers, every fact with its source.</p>` : '';
    return `<details class="kb-world"${open ? ' open' : ''}>
        <summary>${esc(name)}${e.why ? ` · ${esc(e.why[0][0].toUpperCase())}` : ''}</summary>
        ${knowledgeCredit(e.cr)}${knowledgeObserved(e.ob)}${why}${sg}${co}${e.debate ? knowledgeDebate(e.debate) : ''}${ms}${tl}${knowledgeGraph(name, e)}${like}${story}
        <p class="note">Computed from: ${e.src.map(knowledgeSource).join(' · ')}. Not yet reviewed by a person.</p>
      </details>`;
  }

  // Fills the card's .kb-slot once the system's knowledge has loaded (offline: the card simply goes without).
  function fillKnowledge(s, detail) {
    const slot = info.querySelector('.kb-slot');
    if (!slot) return;
    loadKnowledge(s[COL.chunk]).then(() => {
      if (!slot.isConnected) return;   // another system was opened meanwhile
      const worlds = detail.planets.map(p => [p.name, KNOWLEDGE.get(p.name)]).filter(([, e]) => e);
      if (!worlds.length) return;
      const first = worlds.findIndex(([, e]) => e.why);   // open the first world that has a reason to matter
      slot.innerHTML = `<h3 class="facts-title">RESEARCH DOSSIERS</h3>
        ${worlds.map(([name, e], i) => knowledgeWorld(name, e, i === Math.max(first, 0))).join('')}`;
      slot.querySelectorAll('[data-telescope]').forEach(b => b.addEventListener('click', () => showTelescopes(true, b.dataset.telescope)));
      slot.querySelectorAll('[data-world]').forEach(b => {   // the list's buttons and the graph's nodes
        b.addEventListener('click', () => lookup(b.dataset.world));
        if (b.tagName !== 'BUTTON') b.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); lookup(b.dataset.world); }
        });
      });
    }, () => {});
  }

  // The planet profile (docs/plans/OBSERVATORY_SOURCES.md, "Planet profiles"): click a planet on the drawing, or its
  // name in the table, and a profile opens over the system. It shows a large pixel picture, what is measured (and what
  // is not), what the numbers say about what it is made of, the discovery credit and the research dossier
  // (30b-knowledge.js). BACK returns to the system; the arrows step through the planets of this system only.
  // The picture is honest about what it is: Solar System planets are pixel art drawn from NASA's photographs; every
  // other world is an impression made from its size and temperature (no telescope has photographed these), and a
  // candidate is drawn as a ghost with a question mark until NASA confirms it.
  const profileDialog = document.getElementById('planet-view');
  let profileSystem = null;   // { name, detail } of the system on the drawing
  let profileIndex = 0;
  let profileOpener = null;   // the element to give focus back to
  let profileToken = 0;       // a slow dossier load must not fill a planet the player has moved past

  function worldProfileFor(name, detail) { profileSystem = { name, detail }; }

  // What its numbers say it is made of. Only rules stated from measured values, each with its source; never a guess
  // beyond them. Mass from size alone (mass_kind 'estimated') is not a measurement, so it never gives a density.
  const COMPOSITION_REFS = {
    rogers: ['Rogers 2015, most 1.6 Earth-radius planets are not rocky', 'https://doi.org/10.1088/0004-637X/801/1/41'],
    fulton: ['Fulton et al. 2017, the radius gap', 'https://doi.org/10.3847/1538-3881/aa80eb'],
  };
  function worldComposition(p) {
    // The radius that goes with the mass (NASA's, same row: mass_radius), not the KOI table's from another study.
    const rad = p.mass_radius ?? p.radius;
    if (p.mass != null && rad != null && p.mass_kind === 'measured') {
      const rho = 5.51 * p.mass / rad ** 3;   // g/cm3, from Earth's mean density
      const what = rho >= 3.5 ? 'dense like rock and metal'
        : rho >= 1.5 ? 'between rock and gas: some water or a thick atmosphere is likely'
          : 'light: mostly gas, like the giant planets';
      return { text: `Density ${fmt(rho, 1)} g/cm³ (Earth 5.5, water 1.0), from its measured mass and size: ${what}.`,
               evidence: 'measured mass and radius', confidence: 'MEASURED', refs: [] };
    }
    if (p.radius == null) return { text: 'Unknown: neither its size nor its mass is measured.', evidence: 'none', confidence: 'UNKNOWN', refs: [] };
    const r = p.radius;
    const what = r < 1.6 ? 'most planets this small whose mass is measured are rocky'
      : r < 4 ? 'most planets of this size whose mass is measured have a thick envelope of gas or a lot of water (sub-Neptunes)'
        : r < 10 ? 'planets of this size are Neptune-like: mostly gas and ice'
          : 'a planet this large is a gas giant, mostly hydrogen and helium';
    return { text: `No measured mass, so by size alone (${fmt(r, 2)} x Earth's): ${what}.`,
             evidence: 'radius only', confidence: 'SIZE ONLY', refs: r < 4 ? ['rogers', 'fulton'] : [] };
  }

  // IF YOU COULD GO THERE: what its numbers would feel like, worked out from NASA's values in front of the reader.
  // Each line says how sure it is: KNOWN (arithmetic on measured values), ESTIMATE (a value NASA itself estimated, such
  // as a mass from size alone, or a temperature that ignores the atmosphere) or LIKELY (a general rule, with its source).
  // Never a guess beyond them, and never "habitable" or "life" (knowledge/README.md).
  const VISIT_REFS = {
    venus: ['NASA Venus fact sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html'],
    voyager: ['NASA: Voyager 1 travels about 17 km each second', 'https://science.nasa.gov/mission/voyager/'],
  };
  const KM_PER_PC = 3.0857e13, VOYAGER_KM_S = 17, SECONDS_PER_YEAR = 3.156e7;
  function starColourWord(teff) {
    if (teff == null) return '';
    return teff < 3900 ? 'a red' : teff < 5200 ? 'an orange' : teff < 6000 ? 'a yellow-white, Sun-like' : 'a white, hotter-than-the-Sun';
  }
  function lightLeft(ly, now) {
    const year = Math.round(now - ly);
    if (ly < 2000) return `around the year ${year}`;
    if (ly < 12000) return `around ${fmt(-year)} BC${ly > PYRAMID_LY ? ', before the Great Pyramid of Giza was built' : ''}`;
    return `about ${fmt(Math.round(ly / 1000))} thousand years ago`;
  }
  function worldVisit(p, detail) {
    const lines = [];
    const add = (tag, text, ref) => lines.push({ tag, text, ref });
    const gasGiant = p.radius != null && p.radius >= 6;
    // Gravity: mass over radius squared, in Earth units; the radius that goes with the mass (see worldComposition).
    const rad = p.mass_radius ?? p.radius;
    if (p.mass != null && rad != null && p.mass_kind === 'upper limit') {
      add('LIMIT', `Gravity: at most ${fmt(p.mass / rad ** 2, 1)} times Earth's. Its mass is only known to be below ${fmt(p.mass, 1)} Earth masses, so the real pull could be much weaker.`);
    } else if (p.mass != null && rad != null && p.mass_kind !== 'lower limit') {
      const g = p.mass / rad ** 2, est = p.mass_kind === 'estimated';
      const where = gasGiant ? 'at the top of its clouds (a planet this big has no solid ground there)' : 'on its surface';
      const feel = g >= 1.15 ? `Everything would feel ${fmt(g, 1)} times as heavy: a 10 kg backpack would feel like ${fmt(10 * g)} kg, and a jump that lifts you 50 cm on Earth would lift you ${fmt(50 / g)} cm.${g >= 2.5 ? ' Walking would be hard work; rolling might be easier.' : ''}`
        : g <= 0.85 ? `You would feel light: ${fmt(g, 2)} times your Earth weight. A jump that lifts you 50 cm on Earth would lift you ${fmt(50 / g)} cm.`
          : `About the same as on Earth (${fmt(g, 2)} times).`;
      add(est ? 'ESTIMATE' : 'KNOWN', `Gravity ${where}: ${feel}${est ? ' (Its mass is estimated from its size, not measured.)' : ''}`);
    }
    // The year: its orbital period.
    if (p.period != null) {
      const hours = p.period * 24;
      const length = hours < 48 ? `${fmt(hours, 1)} hours` : `${fmt(p.period, p.period < 10 ? 1 : 0)} Earth days`;
      const age = 12 * 365.25 / p.period;
      add('KNOWN', `A year here lasts ${length}. ${age >= 1 ? `Someone 12 years old on Earth would be ${fmt(age)} in its years${hours < 48 ? `: a birthday every ${fmt(hours, 1)} hours` : ''}.`
        : `Someone 12 years old on Earth would not have had a first birthday here yet: one year lasts ${fmt(p.period / 365.25, 1)} Earth years.`}`);
    }
    // Temperature, with the honest caveat: an atmosphere changes everything (Venus).
    if (p.teq != null) {
      const c = p.teq - 273;
      const like = c >= 1538 ? 'hot enough to melt iron (1,538 °C)' : c >= 660 ? 'hot enough to melt aluminium (660 °C)'
        : c >= 327 ? 'hot enough to melt lead (327 °C)' : c >= 100 ? 'hotter than boiling water'
          : c >= 0 ? 'between the freezing and boiling points of water' : c >= -78 ? 'below freezing'
            : c >= -196 ? 'colder than dry ice (-78 °C)' : 'colder than liquid nitrogen (-196 °C)';
      add('ESTIMATE', `About ${fmt(c)} °C if it had no atmosphere: ${like}. An atmosphere can change this a lot: Venus would be about -40 °C by the same sum, but its thick air keeps its surface at 464 °C.`, 'venus');
    }
    // Its star in the sky: apparent width (star radius over distance, in Sun-from-Earth units) and colour.
    if (detail.srad != null && p.sma != null && !detail.home) {
      const wide = detail.srad / p.sma;
      const size = wide >= 1.3 ? `${fmt(wide, 1)} times as wide as the Sun looks from Earth` : wide <= 0.77 ? `${fmt(1 / wide, 1)} times smaller than the Sun looks from Earth` : 'about as wide as the Sun looks from Earth';
      add('KNOWN', `In its sky, ${starColourWord(detail.teff) || 'its'} star would look ${size}${p.insol != null ? `, shining ${p.insol >= 10 ? fmt(p.insol) : fmt(p.insol, 2)} times as strongly as the Sun on Earth` : ''}.`);
    }
    // Size: how many Earths would fit inside.
    if (p.radius != null && p.radius >= 1.3) add('KNOWN', `About ${fmt(p.radius ** 3)} Earths would fit inside it${p.radius >= 6 ? ` (Jupiter holds about 1,400)` : ''}.`);
    // The trip: light-travel time and Voyager 1's speed.
    if (detail.dist_pc != null && !detail.home) {
      const ly = detail.dist_pc * LY_PER_PC, yrs = detail.dist_pc * KM_PER_PC / (VOYAGER_KM_S * SECONDS_PER_YEAR);
      add('KNOWN', `It is about ${fmt(ly)} light-years away: the starlight reaching us tonight left it ${lightLeft(ly, new Date().getFullYear())}. Voyager 1, our fastest-travelling probe leaving the Solar System, would need about ${fmt(Math.round(yrs / 1e6))} million years to get there.`, 'voyager');
    }
    if (!lines.length) return '';
    const ref = k => `<a href="${esc(VISIT_REFS[k][1])}" target="_blank" rel="noopener noreferrer">${esc(VISIT_REFS[k][0])}</a>`;
    return `<h3 class="facts-title">IF YOU COULD GO THERE</h3><ul class="facts">${lines.map(l =>
      `<li>${esc(l.text)} <span class="badge">${esc(l.tag)}</span>${l.ref ? ` <span class="note">(${ref(l.ref)})</span>` : ''}</li>`).join('')}</ul>
      <p class="note">Worked out from the measured values above (NASA Exoplanet Archive, Kepler). KNOWN: arithmetic on measured
        values. ESTIMATE: it rests on a value NASA estimated, or on a temperature that ignores the atmosphere. LIMIT: NASA's
        table gives only a bound.</p>`;
  }

  // The picture: a lit sphere on a 120-pixel canvas, drawn with the map's own planet looks (20-system.js).
  function drawProfilePlanet(canvas, p) {
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k++) {   // a few fixed background stars
      ctx.fillStyle = hash(`${p.name}s${k}`) < 0.2 ? '#9aa6d6' : '#3a4366';
      ctx.fillRect(Math.floor(hash(`${p.name}x${k}`) * W), Math.floor(hash(`${p.name}y${k}`) * H), 1, 1);
    }
    const r = 40, cx = W / 2, cy = H / 2, lx = -0.8, ly = -0.6;
    if (p.art && SOLAR_ART[p.art]) {
      solarPlanet(ctx, cx, cy, { ...p, size: p.art === 'saturn' ? 26 : r, noMoon: true }, lx, ly, 0);
      return;
    }
    const known = p.radius != null || p.teq != null;
    const color = known ? planetColor(p.teq) : '#8a8f9e';
    bigPlanet(ctx, cx, cy, r, color, known ? planetLook(p) : 'plain', String(p.koi || p.name), lx, ly);
    const ghost = p.status === 'candidate';
    if (ghost) {   // a candidate: every other pixel left dark, like the hollow rings on the map
      ctx.fillStyle = '#070b1a';
      for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1 + (y % 2); x <= cx + r + 1; x += 2) ctx.fillRect(x, y, 1, 1);
    }
    if (ghost || !known) {   // the map's question mark, four times larger
      ctx.fillStyle = ghost ? '#ffd34d' : '#e6ecff';
      QUESTION.forEach((row, y) => [...row].forEach((bit, x) => {
        if (bit === '1') ctx.fillRect(cx - 10 + x * 4, cy - 14 + y * 4, 4, 4);
      }));
    }
  }

  // The same four looks as the map (planetLook), drawn large: a soft terminator, and a texture the same every time
  // for the same planet (seeded by its id). Bands for a giant, a dark crust with lava for a very hot world, polar caps
  // for a cold small one, a mottled surface otherwise.
  function bigPlanet(ctx, cx, cy, r, color, look, seed, lx, ly) {
    const cell = (dx, dy, k) => hash(`${seed}${k}${Math.floor((dx + r) / k)},${Math.floor((dy + r) / k)}`);
    const tilt = (hash(seed + 't') - 0.5) * 0.4, storm = hash(seed + 'o') < 0.5;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      for (let dx = -w; dx <= w; dx++) {
        const lit = (dx * lx + dy * ly) / (r + 0.5);
        const f = lit > 0.45 ? 1.15 : lit > 0.1 ? 1 : lit > -0.2 ? 0.84 : lit > -0.45 ? 0.6 : 0.38;
        let c = color, g = 1;
        if (look === 'giant') {
          const band = Math.floor(((dy + dx * tilt + 3 * Math.sin(dx / 6 + hash(seed) * 6)) + r) * 6 / r);
          g = band % 2 ? 0.78 : 1.08;
          const sx = dx - r * 0.3, sy = dy - r * 0.25;
          if (storm && sx * sx / 4 + sy * sy < r * r / 60) { c = shade(color, 1.35); g = 1; }   // a storm
        } else if (look === 'molten') {
          c = cell(dx, dy, 6) < 0.5 ? '#5a2a1e' : '#4a2018';   // a dark crust
          const n = cell(dx, dy, 3);
          if (n < 0.14) { c = n < 0.04 ? '#ffe08a' : '#ff8a3c'; g = Math.max(1, 0.95 / f); }   // lava glows on the night side too
        } else {
          const n = cell(dx, dy, 5);
          g = n < 0.3 ? 0.86 : n > 0.85 ? 1.1 : 1;
          if (look === 'icy' && Math.abs(dy) > r * 0.74) { c = '#eef6ff'; g = 1; }
        }
        ctx.fillStyle = shade(c, f * g);
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  function pictureNote(p) {
    if (p.art && SOLAR_ART[p.art]) return 'PIXEL ART drawn from NASA\'s photographs of it.';
    if (p.status === 'candidate') return 'A PLACEHOLDER: a candidate, not yet confirmed as a planet. Drawn from its size and temperature, with a question mark until NASA rules.';
    if (p.radius == null && p.teq == null) return 'A PLACEHOLDER: its size and temperature are not measured, so there is nothing to draw it from.';
    return 'AN IMPRESSION, not a photograph: no telescope has seen this world itself. Colour from its temperature, '
      + 'bands for a giant, lava for a very hot world, ice caps for a cold small one.';
  }

  // Naming credit (OS-2, docs/plans/OBSERVATORY_SOURCES.md): every name a world goes by and who gave it. A Kepler
  // world's names are catalogue designations, each given by a team; none is on the IAU's NameExoWorlds 2019 list
  // (checked 12 Dec 2026), so no proper name is shown.
  const NAME_SOURCES = {
    koi: ["NASA Exoplanet Archive: the KOI table", 'https://exoplanetarchive.ipac.caltech.edu/docs/PurposeOfKOITable.html'],
    kic: ['Brown et al. 2011, the Kepler Input Catalog', 'https://doi.org/10.1088/0004-6256/142/4/112'],
    archive: ['NASA Exoplanet Archive', 'https://exoplanetarchive.ipac.caltech.edu/'],
  };
  function worldNames(p, detail) {
    if (detail.home) return '';
    const src = k => `<a href="${esc(NAME_SOURCES[k][1])}" target="_blank" rel="noopener noreferrer">${esc(NAME_SOURCES[k][0])}</a>`;
    const items = [];
    const koi = /^K(\d{5})\.(\d{2})$/.exec(p.koi || '');
    if (koi) items.push(`<b>KOI-${esc(String(Number(koi[1])))}.${esc(koi[2])}</b>: its Kepler Object of Interest number, given by the
      Kepler team when its signal was first flagged as a possible planet (${src('koi')}).`);
    if (/^Kepler-\d+ ?[a-z]$/.test(p.name) && p.status !== 'candidate') items.push(`<b>${esc(p.name)}</b>: its name since it was
      confirmed${p.year ? ` (${esc(String(p.year))})` : ''}: the number is the star's Kepler number, and the letter is the
      planet's, starting at b (${src('archive')}).`);
    if (p.toi) items.push(`<b>${esc(p.toi)}</b>: its TESS Object of Interest number, given by NASA's TESS team when TESS saw it
      again (${src('archive')}).`);
    if (detail.kepid) items.push(`<b>KIC ${esc(String(detail.kepid))}</b>: its star's number in the Kepler Input Catalog, the list of
      stars Kepler could watch, made before launch (${src('kic')}).`);
    return items.length ? `<h3 class="facts-title">ITS NAMES, AND WHO GAVE THEM</h3><ul class="facts">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
  }

  function profileRows(p) {
    const v = (x, d, unit = '') => (x == null ? '<span class="unknown">unknown</span>' : `${esc(fmt(x, d))}${unit}`);
    const how = { estimated: ['~', ' (estimated from its size, not measured)'], 'upper limit': ['at most ', ' (an upper limit: not yet measured exactly)'],
      'lower limit': ['at least ', ' (a lower limit: not yet measured exactly)'] }[p.mass_kind] || ['', ''];
    const mass = p.mass == null ? v(null) : `${how[0]}${esc(fmt(p.mass, 2))} x Earth's${how[1]}`;
    return [
      ['Size', v(p.radius, 2, " x Earth's")], ['Mass', mass], ['Year', v(p.period, 2, ' days')],
      ['Distance from its star', v(p.sma, 3, ' AU')], ['Temperature', v(p.teq, 0, ' K (if it had no atmosphere)')],
      ['Sunlight', v(p.insol, p.insol != null && p.insol < 10 ? 2 : 0, " x Earth's")],
      ['Found', p.year == null ? v(null) : esc(String(p.year))],
    ].map(([k, val]) => `<tr><th scope="row">${esc(k)}</th><td>${val}</td></tr>`).join('');
  }

  function renderWorldProfile() {
    const { name: system, detail } = profileSystem, p = detail.planets[profileIndex], n = detail.planets.length;
    const token = ++profileToken;
    delete profileDialog.dataset.moon;   // a moon's page (30e-moon-page.js) gives way to its planet
    const comp = worldComposition(p);
    const refs = comp.refs.map(k => `<a href="${esc(COMPOSITION_REFS[k][1])}" target="_blank" rel="noopener noreferrer">${esc(COMPOSITION_REFS[k][0])}</a>`);
    const status = p.status === 'confirmed' ? 'CONFIRMED PLANET' : p.status === 'candidate' ? 'CANDIDATE' : p.status === 'other' ? 'CONFIRMED PLANET' : '';
    profileDialog.innerHTML = `
      <div class="profile-head">
        <button type="button" class="ghost" id="profile-back" aria-label="Back to ${esc(system)}">← ${esc(system.toUpperCase())}</button>
        <span class="profile-steps">
          <button type="button" class="ghost" id="profile-prev" aria-label="Previous planet in this system"${n < 2 ? ' disabled' : ''}>‹</button>
          <span>${profileIndex + 1} / ${n}</span>
          <button type="button" class="ghost" id="profile-next" aria-label="Next planet in this system"${n < 2 ? ' disabled' : ''}>›</button>
        </span>
      </div>
      <h2 id="planet-view-title">${esc(p.name)}</h2>
      <p class="profile-status">${esc(status)}${p.status === 'candidate' ? ` · ${statusText(p)}` : ''}${p.note && p.status !== 'candidate' ? ` · ${esc(p.note)}` : ''}</p>
      <figure class="profile-figure">
        <canvas width="120" height="120" role="img" aria-label="${esc(`Pixel picture of ${p.name}`)}"></canvas>
        <figcaption>${esc(pictureNote(p))}</figcaption>
      </figure>
      ${worldNames(p, detail)}
      <h3 class="facts-title">WHAT IS MEASURED</h3>
      <table class="profile-facts"><tbody>${profileRows(p)}</tbody></table>
      <h3 class="facts-title">WHAT IT IS MADE OF</h3>
      <p>${esc(comp.text)} <span class="badge">${esc(comp.confidence)}</span></p>
      <p class="note">From: ${esc(comp.evidence)}${refs.length ? ` · ${refs.join(' · ')}` : ''}. A rule from the numbers, not reviewed by a person yet.</p>
      ${worldStudiesHtml(p)}
      ${worldVisit(p, detail)}
      ${p.url ? `<p><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${p.art ? 'NASA: its page' : "NASA's record of it"}</a></p>` : ''}
      <div class="profile-dossier"><p class="status"><img src="loading-still.png" width="40" height="44" alt=""> Loading its ${detail.home ? 'moons' : 'dossier'}...</p></div>`;
    drawProfilePlanet(profileDialog.querySelector('canvas'), p);
    profileDialog.querySelector('#profile-back').addEventListener('click', closeWorldProfile);
    profileDialog.querySelector('#profile-prev').addEventListener('click', () => stepWorldProfile(-1));
    profileDialog.querySelector('#profile-next').addEventListener('click', () => stepWorldProfile(1));
    const slot = profileDialog.querySelector('.profile-dossier');
    const sys = byName.get(system.toLowerCase());
    const fill = () => {
      if (token !== profileToken) return;
      const e = KNOWLEDGE.get(p.name);
      slot.innerHTML = e ? knowledgeWorld(p.name, e, true) : '';
      slot.querySelectorAll('[data-world]').forEach(b => b.addEventListener('click', () => { closeWorldProfile(); lookup(b.dataset.world); }));
    };
    if (sys && !detail.home) loadKnowledge(sys[COL.chunk]).then(fill, () => { if (token === profileToken) slot.innerHTML = ''; });
    else if (detail.home) {   // a Solar System planet: its moons and who found them (OS-4)
      loadProfileMoons().then(() => {
        if (token !== profileToken) return;
        slot.innerHTML = `${profileMoonList(p.name)}<div class="flight-log"></div>`;
        slot.querySelectorAll('[data-moon]').forEach(b => b.addEventListener('click', () => openMoonPage(b.dataset.moon)));
        fillFlightLog(slot.querySelector('.flight-log'), p.name, null, () => token === profileToken);   // 30g (SSR-3)
      },
        () => { if (token === profileToken) slot.innerHTML = ''; });
    } else slot.innerHTML = '';
  }

  // The Solar System's moons, from NASA JPL's Solar System Dynamics (data/moons.js, scripts/knowledge/fetch_moons.py):
  // each with the year it was found and who found it, the largest with their size. Loaded the first time it is needed.
  let profileMoonsLoad = null;
  function loadProfileMoons() {
    if (!profileMoonsLoad) {
      profileMoonsLoad = Promise.all([loadScript('data/moons.js'), loadScript('data/solar.js')]);   // solar.js: moon pages
      profileMoonsLoad.catch(() => { profileMoonsLoad = null; });
    }
    return profileMoonsLoad;
  }
  function profileMoonList(planet) {
    const data = window.STARMAP_MOONS, moons = data && data.planets[planet];
    const dwarf = window.STARMAP_SOLAR && window.STARMAP_SOLAR.dwarf_moons && window.STARMAP_SOLAR.dwarf_moons[planet];
    if ((!moons || !moons.length) && dwarf) {   // SSR-5: JPL's tables list only the planets' and Pluto's moons
      return `<h3 class="facts-title">MOONS (${esc(fmt(dwarf.moons.length))})</h3>
        <ul class="facts">${dwarf.moons.map(m => `<li><b>${esc(m)}</b></li>`).join('')}</ul>
        <p>${dwarf.lines.map(l => `"${esc(l)}"`).join(' ')}</p>
        <p class="note">Quoted word for word from ${solarLink(dwarf.source)}.</p>`;
    }
    if (!moons || !moons.length) return `<h3 class="facts-title">MOONS</h3><p>None in NASA JPL's table of planetary moons.</p>`;
    const line = ([name, prov, year, by, radius, density]) => `<li><b>${esc(name)}</b>${prov ? ` (${esc(prov)})` : ''}${
      moonHasPage(name) ? ` <button type="button" class="ghost moon-open" data-moon="${esc(name)}" aria-label="Open ${esc(name)}'s page">OPEN</button>` : ''}:
      ${year == null ? 'known since prehistory' : `found ${esc(String(year))} by ${esc(by)}`}${
      radius != null ? ` · radius ${esc(fmt(radius, 1))} km` : ''}${density != null ? ` · density ${esc(fmt(density, 2))} g/cm³` : ''}</li>`;
    const big = moons.filter(m => m[4] != null).sort((a, b) => b[4] - a[4]);
    const rest = moons.filter(m => m[4] == null);
    const more = rest.length ? (big.length ? `<details><summary>${esc(plural(rest.length, 'smaller moon'))}, in order of discovery</summary>
        <ul class="facts">${rest.map(line).join('')}</ul></details>` : `<ul class="facts">${rest.map(line).join('')}</ul>`) : '';
    const [disc, phys] = data.urls.map(u => esc(u));
    return `<h3 class="facts-title">MOONS (${esc(fmt(moons.length))}), AND WHO FOUND THEM</h3>
      ${big.length ? `<ul class="facts">${big.map(line).join('')}</ul>` : ''}${more}
      <p class="note">From NASA JPL Solar System Dynamics: <a href="${disc}" target="_blank" rel="noopener noreferrer">discovery
        circumstances</a> and <a href="${phys}" target="_blank" rel="noopener noreferrer">physical parameters</a> (JPL updated
        ${esc(data.jpl_updated)}, read ${esc(data.retrieved)}); names approved by the IAU.</p>`;
  }

  // The open profile's planet, for the address bar (25-system-controls.js rememberView); '' when closed.
  function worldProfileName() {
    return profileDialog.open && profileSystem ? profileSystem.detail.planets[profileIndex].name : '';
  }

  function stepWorldProfile(d) {
    const n = profileSystem.detail.planets.length;
    profileIndex = (profileIndex + d + n) % n;
    renderWorldProfile();
    profileDialog.querySelector(d < 0 ? '#profile-prev' : '#profile-next').focus();
    rememberView();
  }

  function openWorldProfile(name, opener = document.activeElement) {
    if (!profileSystem) return false;
    const i = profileSystem.detail.planets.findIndex(p => p.name === name);
    if (i < 0) return false;
    profileIndex = i;
    profileOpener = opener;
    renderWorldProfile();
    if (!profileDialog.open) profileDialog.showModal();
    profileDialog.querySelector('#profile-back').focus();
    rememberView();
    return true;
  }

  function closeWorldProfile() { if (profileDialog.open) profileDialog.close(); }
  profileDialog.addEventListener('close', () => {
    ++profileToken;
    rememberView();
    if (profileOpener && profileOpener.isConnected) profileOpener.focus();
    profileOpener = null;
  });
  profileDialog.addEventListener('keydown', e => {
    if (profileDialog.dataset.moon) return;   // a moon's page has no next or previous planet
    if (e.key === 'ArrowLeft' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(-1); }
    else if (e.key === 'ArrowRight' && !e.target.closest('a')) { e.preventDefault(); stepWorldProfile(1); }
  });
  // The table's planet names open their profile (30-info.js marks them data-profile).
  info.addEventListener('click', e => {
    const b = e.target.closest('[data-profile]');
    if (b) openWorldProfile(b.dataset.profile, b);
  });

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

  // ---------------------------------------------------------------- the round moons' pixel art (generated)
  // Made by scripts/starmap/make_moon_art.py from NASA's photos of each moon (pixel-art/references/solar-system/):
  // each grid cell is a tone from darkest (0) to brightest, taken from the photo; . is outside the disc, drawn in the
  // `edge` tone. Do not edit: run the script. SOLAR_ART (40-home.js) samples a grid at any size.
  const MOON_ART = {
    moon: { tones: ['#5c5a57', '#77746f', '#b3b0a9', '#e4e2dc'], edge: 2, grid: [
      '................................................................',
      '..........................222222222222..........................',
      '......................22222222222222222211......................',
      '....................222222222222222222222222....................',
      '..................2223222222222222222222222222..................',
      '................22222222222222222222222222222222................',
      '..............222222222222222222222222222222222222..............',
      '.............22222222222222222222222222222222222222.............',
      '............2222222222222222222222222222222222222222............',
      '...........222222222222222222222222222222222222222222...........',
      '..........22222222222222222222222222222222222222222222..........',
      '.........2221122222221222222222222222222222222222222222.........',
      '........121222222211211222222222222222222222222222222222........',
      '.......02112222221112211222222222222211222222222222222122.......',
      '......0100122222101111112222222211221112222222222222111122......',
      '......0101222110001111122222222111111111122222222221110022......',
      '.....010122221100001111222222221111111100122222222211000022.....',
      '.....010022220000001111122222222111111110122222222221000022.....',
      '....00000222100000111111222222221111111110222222222220000222....',
      '....00000221000000011111122222211101111111022211222221001212....',
      '...0000011100100000111112222222100011101101222102222221122112...',
      '...0000011100100000111122222222100011110100011000222222222112...',
      '..000000010011000101122222222221000011100000000000012222222121..',
      '..000000111111111111121122222221111111110000000000121122222121..',
      '..000001100110011111111111122221111122210000000000112200111122..',
      '..000001110110011111111111122221112112200000000000011100001112..',
      '.00000121100001011211111112221110121121000000000010111000011221.',
      '.00000121100012111211112122221110011222100000000110110000011121.',
      '.00000221000112122112222211111100001222200000011221210000011222.',
      '.00000111100011122222222111001221112222210000011222221000012222.',
      '.00000000111012222222222211012222222222221000112222221000112222.',
      '.00000000111012222222222211122222222222222111112222221100122222.',
      '.00000000012012222222222210022222222322222222222222222211112222.',
      '.00000000011201222232222100012222222222222222222222222212212222.',
      '.00000000012211222222211110011122222222222332222222222222212222.',
      '.00000000012221122222211111122112222222222332222222222222222222.',
      '.10000000012221222222211111222222222222222232332222222222222222.',
      '.11000000012221212222221111222222222222222233332222222222222222.',
      '..200000000111112222222222222222222223222332333322222222222222..',
      '..220000000111111222212222222222222222222223333322222222222222..',
      '..220000000000111122122222122222222222222232333322222222222222..',
      '..220000000000011111122222112222222222222322323222222222222222..',
      '...2000000000001122212222211122222222222322322223222222222232...',
      '...2200000000001122201112221122222222222223222233222222223222...',
      '....01000000000011210111222112222222232233322223222222222222....',
      '....02100000000001111122222211222322222232322222222222222222....',
      '.....221000000200001122112221222232232233322232222222222222.....',
      '.....222111111221100122112111122232232233322232222222222222.....',
      '......2221212222111112222111111222223333222222222222222222......',
      '......2222211222201222222211111122333333322222222222222222......',
      '.......22222222100012112211111122333333332222222222222222.......',
      '........222222210000111112111222233333332322223222222222........',
      '.........2222222110001221222222233333333322232222222222.........',
      '..........22222211011221222222223333333322233222222222..........',
      '...........222222211222112222222333333333322222222222...........',
      '............2222222222222222222333333333332222222222............',
      '.............22222222222222223333333333333222222222.............',
      '..............222222222222222223333333333322223222..............',
      '................22222222222222223333333232222322................',
      '..................2222222222222222333222223322..................',
      '....................222222222222222222233323....................',
      '......................22222222223233333322......................',
      '..........................222222222222..........................',
      '................................................................',
    ] },
    io: { tones: ['#382d12', '#8d712e', '#af9c42', '#c6b958', '#dcd37b', '#ffffb7', '#ffffdb'], edge: 3, grid: [
      '................................................................',
      '................................................................',
      '.........................00001112222321.........................',
      '.....................0001003311122003211234.....................',
      '...................00002111133222222302112344...................',
      '.................111222221113223322221111124434.................',
      '...............1111123322112222222111111322233444...............',
      '..............211122222222211222111122213442233344..............',
      '.............22222322223332122211111332114433332222.............',
      '............2233333322222222222111122211134332220222............',
      '...........322333333322222222222222222111233332222322...........',
      '..........33222333222222222222221222222222333332223320..........',
      '.........4453222222222112222222212222222022344433333332.........',
      '........455542222222222222222112122212220222443333333323........',
      '.......23355421222222222222221112222211222222333233344233.......',
      '......2334554221122222222222211122222222222223322223443233......',
      '......4554332221122222222222221122233322233224323333333333......',
      '.....455532233222222211222222111112333322232343433243334444.....',
      '.....555432233232222212322232111123333432220433442243333434.....',
      '....55554322333233322233112321222333333432303444433333333334....',
      '....55554322223233211232003022222322334433200444443333322334....',
      '...5555543322022232112322344323323203343332004444333233323345...',
      '...5555554432202343223323343322222233343330444444333233023345...',
      '...5555545544334443223333233322200333330443444344333333032345...',
      '...5555555554444443223332023333200333334443344434443333333334...',
      '..555555554454444433333332233333333333344433344444443333333345..',
      '..555555554444334433323333233443334343344433444444443333333345..',
      '..555555554444444332323333334443344444444444444444444433333444..',
      '..555554553344443223233333444443333344444444444444443344333444..',
      '..555554454444443232233334444444333344444444444444444444444344..',
      '..555554334444433332334444444444444444444444344444444444443304..',
      '..555444334444433333332344344444444444444444333444444444443344..',
      '..555544434444433223320233333444444444434444333444444444443444..',
      '..555544444044433333320033444444443344423404333343344444444344..',
      '..555544444444433333332333444444444234432003443333344444444004..',
      '..555544444444443433333333344444444233322223343443340444433444..',
      '..555454444444444443333322334444444323322333344444344444434444..',
      '..545555444444444443333332334444444432344444334444344444444445..',
      '..544454444434443333333322223444444430344444334444444443334455..',
      '...5544433444333333333322222233444444333444444444443444333445...',
      '...5544433333222333333332222223344444333433444444440354333445...',
      '...5544444322222332222333222222234444334434443334444454333445...',
      '...5544443332222333022333222220333344444333344444444454330445...',
      '....55434332222233322233323333332233334333333333443334433344....',
      '....54433332222220322233333333332222233333333334433223443344....',
      '.....443333322222332222333222232222222333333444433323444344.....',
      '.....443333332222222220223320232222222333333444433333444444.....',
      '......4333333222222220222333233232222233333444442222203344......',
      '......4333333232222222222233333333222223333333442112233344......',
      '.......43333332222222222222233333222222333333332111112233.......',
      '........333332222222222200233333222002222332002222112224........',
      '.........3332222222222223332333332222222322222222222334.........',
      '..........33222211233222233322333323332222222200233334..........',
      '...........332222012322112333222333333332222233222222...........',
      '............3322221111222223222233333343222222323322............',
      '.............22222211122112322122123443323222233222.............',
      '..............222221111111332122112234322233333222..............',
      '...............2211111012233320001123422223033322...............',
      '.................110001002221100111113222230332.................',
      '...................10000002221011111111122333...................',
      '.....................0000220000111111112223.....................',
      '.........................22200000000122.........................',
      '................................................................',
      '................................................................',
    ] },
    europa: { tones: ['#b39b81', '#c4bba5', '#d2cfc5', '#dfe0e5'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................22222222222222.........................',
      '.....................1122222222233222222333.....................',
      '...................11112222222223233332223333...................',
      '.................111111222222222233333333333333.................',
      '...............1111111122222222222333333333333332...............',
      '..............111111112222222222223333333333333332..............',
      '.............11121111122222222322233333333333333322.............',
      '............1112222222222222233323333333333333333333............',
      '...........111112222222222223332233333333333333333333...........',
      '..........11111122222222223333322223332333333333333332..........',
      '.........1111111122222222222221112233222333333333332221.........',
      '........111111111122222222112222333333333333333322222110........',
      '.......11111111111222222222233333333333333333333322222110.......',
      '......1111111111222222223333333333333333333333333222221100......',
      '......1111111122222333223333333333333333333333332222221000......',
      '.....111111111122233322333332322333333332333333221122111100.....',
      '.....111111111222333333333332322212211223323222221122111100.....',
      '....11111111122222333333332332221110121222222222210111111000....',
      '....11111112222222332332222222112110111123323323210110100100....',
      '...1111111222222112222211222222222211222233333331100000100000...',
      '...1111111222211112221111222222222222233233322332210000001100...',
      '...1111112222211112222111222222222233333233333322210000000110...',
      '...1111112222221112211212222222222333333333332222211000000000...',
      '..111111112222111122121112222322322333332222222121110000000000..',
      '..111111112212112222122222222223222223322222222111100000001000..',
      '..111111111111122221122112222232211222222222222111100000001100..',
      '..111111111111122212221112222222211112111112111111000000000010..',
      '..112111111111112122222221222222211222220011001000000000000000..',
      '..122111111111111222222211222222222222221111111111000000000000..',
      '..121111111111111221112211112222222233211111111111000000000000..',
      '..111111111111111111111111111122222223211121111100000000000000..',
      '..111111111111111111111111111122222222221221111110000000000000..',
      '..111111111111111111111111111112222222222211110110000000000000..',
      '..111111111111111111111111110011111222222221100000000000000000..',
      '..111111111111111111111111100000012222222222100110000000000000..',
      '..111111111111111111111111211111122222222221111100000001110000..',
      '..111111111111111111111111321111222211111121111111000011100000..',
      '...1111111111111001111111222221222211111211111111111111110000...',
      '...1111111110111000111111122222212222211121111111111211110000...',
      '...2211111111000011111111122222221122221111111122221221110000...',
      '...2211111011101000011111112222222211222222112222221110000000...',
      '....22111100000110011111111122222222211222222222221111100101....',
      '....22211100000010011111111222222222322211122222222111111111....',
      '.....221111000000011111111222332333233322222222222221111111.....',
      '.....221111111111111111111222333332322222322322221111211121.....',
      '......2111111111111111111111232223222222223332322221211121......',
      '......2221111111111111112222223333333222223333322222322222......',
      '.......22211111112221112122333333333333232233332222222222.......',
      '........222212222222122222233333333332333322233222222222........',
      '.........2222222332222222333333333333323322322223223222.........',
      '..........32233323333222232233333222322222222223322232..........',
      '...........333333333332223333333323333333333333332233...........',
      '............3333333333223333333322223333333333333332............',
      '.............33333333333333333333333333333322322222.............',
      '..............333333333333333333333333333333333333..............',
      '...............3333333333333333333333333333333333...............',
      '.................333333333333333333333333333333.................',
      '...................33333333333333333333333333...................',
      '.....................3333333333322222223222.....................',
      '.........................33333333333332.........................',
      '................................................................',
      '................................................................',
    ] },
    ganymede: { tones: ['#603a1c', '#81603f', '#8e7d6a', '#dab89c', '#ffdcbc'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................44444444433334.........................',
      '.....................1233244444443223344444.....................',
      '...................11112243444411122334444444...................',
      '.................000111244434231111123344444444.................',
      '...............2000000024430032222111222334434444...............',
      '..............222000000244310021100001111233333443..............',
      '.............22222001123331000000010010011222333333.............',
      '............2222220011133310000000100100111222222233............',
      '...........002222331111333200000000001000101111122223...........',
      '..........00002201311113332100000000010011101111111223..........',
      '.........0000011102211343321111000000010111111011011123.........',
      '........000000001012123344211110000011100011111000000123........',
      '.......00000001001012233433342100000010000001100000000123.......',
      '......0000000010111113333344421010000100000000000000011122......',
      '......0000000011221112333332211001101000000000000000011122......',
      '.....000000001111111123333331101011111000000000000000001221.....',
      '.....000000001111111123333331110111220000000000000000011111.....',
      '....00000001111111111233333331111100110000000000000000000001....',
      '....00000000111111111123333223121000111000000000001001100001....',
      '...0000000001111121114233333122120011100000000000010010000012...',
      '...0000000011111221122223333212121101000000001110111000100102...',
      '...0000000011111111111233343333222111000000112210111101111101...',
      '...0000000001111111111223333334212111000001112210111100111101...',
      '..000000000011111121211133333333111111122011111111111111211122..',
      '..000000000001111122111114433333222111122000011111111111221122..',
      '..000000000001211221111113322223332212221000001111111111222222..',
      '..000000000001321121111112212222322211221001101112222111222222..',
      '..000000000211321121111111212122222221111110001111222111222222..',
      '..000000003322221121111211222111222222111121100111222112222222..',
      '..000000012221110021112211211212222222211022210001222122222222..',
      '..000000011221221021112221211112222222210123321111222222222222..',
      '..000000001221122221111111211111122222211222222222222222222222..',
      '..000000000122122222222111211110122222211122222222222222222222..',
      '..000000000112122222222222111101111122211122222222222222222222..',
      '..000000000111122222222222111000001111111222212222222222222222..',
      '..000000001011122222222221100100001121112222212222222222222122..',
      '..000000000001122222222211110000100121111222212222222222211222..',
      '...0000000001012222222222111111111011222112111222211222221222...',
      '...0000000000112122222232112211111111122211112222221122222122...',
      '...0000000000011222232332222211111111112211222222211222221122...',
      '...0000000000011222333343222211111111111122221212111222222222...',
      '....00000000011123233334432222112211111112222211211122222222....',
      '....00000000002223333343333222222211111112222211222111222222....',
      '.....000000000122333333443322222332122111222222211211211222.....',
      '.....000000000112333344333332222222122221222222222211112222.....',
      '......0000000122233333332212211222221222222222222222222122......',
      '......0000001112233332222221211122222222222222222222222222......',
      '.......00000000122333322233222222222222222222222222222222.......',
      '........000000012223333233211222221122222222222222222222........',
      '.........0000001123233332221122222222223322222222222222.........',
      '..........00000112222233300001222222222332222222222222..........',
      '...........000011112223332222222222222222222222222222...........',
      '............0000012222222222222222222222222222222222............',
      '.............00001222222212222112122222222222222222.............',
      '..............000011110001111111211222222222222222..............',
      '...............0000010000111112222222222222222222...............',
      '.................000011011111222222222222222222.................',
      '...................00000011112222222222222222...................',
      '.....................0000011122222211222222.....................',
      '.........................11111111111122.........................',
      '................................................................',
      '................................................................',
    ] },
    callisto: { tones: ['#464138', '#756555', '#9c8c7d', '#d5c8c0', '#fcede5'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................11101111122222.........................',
      '.....................1111110011100112221111.....................',
      '...................11122111000111111221111000...................',
      '.................110111221100101110001111111011.................',
      '...............1100121211111000000000111221001100...............',
      '..............211022222211111010000110111221111111..............',
      '.............21112244221111101110001100111222222111.............',
      '............1111122422111121111111111111111122211111............',
      '...........011111422221111211222111111111111221211111...........',
      '..........01111112111211110012221111111221222122121112..........',
      '.........0012211111111112101111111114111221122211122222.........',
      '........100242111000011221111121111111112221222211222222........',
      '.......01112221110101211111112411121112222222222212221122.......',
      '......0121122211111111211101122114211222244442422112221122......',
      '......0212221111111111111011210012214222244442222121111112......',
      '.....111222221111111111010111100142111122243221111222111011.....',
      '.....011122221111111101010111100411111122222332111212410011.....',
      '....00122222211111000100000111100010011212222222111112111000....',
      '....00112221142111001000010111001000002411122421211112111000....',
      '...0011122211211111100021010010011100012211112211111111100000...',
      '...0011222212111121100112011012111101122211112211111111200110...',
      '...0111222221111121110001111012141100111212212111111112200100...',
      '...0112222211111111001000000000011101111212421111000222220010...',
      '..011222222111111100010000000000111111112421211111110124410000..',
      '..011222121111111100100001101001112210112211110011011124410000..',
      '..111121111111111101000011111000012210121210010100012222210000..',
      '..111121111111110011000000440010111111144110011100012222100100..',
      '..111222110010110011000001111010101110122111124100112111000100..',
      '..111121110110000010010112111110101210011112222111121211001000..',
      '..421121101111000000011114211110001221101112122221011121011110..',
      '..321111100111000000011111111121111001111222122210001112001011..',
      '..321111110011400000111222114112441110100221420011011011121101..',
      '..211112110011441000011222211114442210100021100012111011242100..',
      '..221122211011111000011221112112242441000021001122410122242100..',
      '..241122221100111000012412112242222241000242114422211222211104..',
      '..111222422210110000011214244444222122101211124442211122210000..',
      '..111222421220001000011122144221224211122111142442241212210000..',
      '...1122111210000000000111111221222122222411122222422111111000...',
      '...2211111100000000000000000111211222222421124421111000100000...',
      '...2111410001000000110000011121112224222422124421100000400110...',
      '...4211111011100000001000111121212222224224424110010000002220...',
      '....21112200110000000000001111222223444442220000000000002422....',
      '....22114200000140000000000011122223444442200000001000002421....',
      '.....212210011014400010000010002444444444210011001100000011.....',
      '.....212110111100110010000001002222444241120011122100000001.....',
      '......1221100100000000000000011242224221000000122000000000......',
      '......2211100000000000000000001422222244411200011000000000......',
      '.......22111000000001110000000042222221011120000000000000.......',
      '........222111100000001100000011112224110000000400000000........',
      '.........2211141100000010100001112121111001100000000000.........',
      '..........22111142000000010001110002441000010001100000..........',
      '...........211242410000000000041000121001004000000000...........',
      '............1124211000000011000112211012014400040000............',
      '.............11211110000000122422221044214000000001.............',
      '..............111111112211114443334111421111000101..............',
      '...............2241111444411243222421011241111110...............',
      '.................442112442212223322111001112422.................',
      '...................42112222224444444111000244...................',
      '.....................2222444444444411412211.....................',
      '.........................24444444441111.........................',
      '................................................................',
      '................................................................',
    ] },
    mimas: { tones: ['#5b5b5b', '#7a7a7a', '#9a9a9a', '#ececec'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................11000000000010.........................',
      '.....................0100000000000000010100.....................',
      '...................11012112210000111100001100...................',
      '.................001001121112000000022100011022.................',
      '...............1011100111111100011110111001110100...............',
      '..............111111112211110100011111101011110011..............',
      '.............11111011111101101110111112211111000111.............',
      '............2211110011111100011101111112311111001100............',
      '...........111011111111101110101010100123111110010100...........',
      '..........11111011111111001110011110001121111111200011..........',
      '.........1111111111111110000111011000111112111122000011.........',
      '........211111111111111101001011110101100121111212010111........',
      '.......22122111111111111101110111000101011111112131100112.......',
      '......2211211111111211111011111110012011111112221122110012......',
      '......2222211111112112211100011111012111111311221021110002......',
      '.....222222111111122122111101111111211211111120100023211111.....',
      '.....222111111111111122111112111121122211111200000112231111.....',
      '....22222111111111111111111121111221112211121000011123331110....',
      '....22221111111111111111111221111221012112120000000122331100....',
      '...2222211101111111111111212211112210122122000001101213331001...',
      '...2222111101111112111111212211122210121022000001002212333110...',
      '...2112111111111112111111211111021121111021000101102212333201...',
      '...2211111111111111111111221110111111211121000101221212233210...',
      '..222111111111121111111111111111111112212200001012311122333000..',
      '..222112211111122111111111221111111111212200000012300212333301..',
      '..222222221112222111111221221111211112121100001112300112333311..',
      '..222122221122222111111222211112312122221100001112310012332311..',
      '..222122222122222111111222111112211221111200000111210123223311..',
      '..211112211122222111111122111122211221122210011111100222233300..',
      '..211112111122211111112221112222111221213120001111000222333300..',
      '..212222112221111111112211122222221211222120022100001223333300..',
      '..112221122111111111112211111222221112221122022010011233333300..',
      '..222221111111111001123211012122221122211212012111222233332000..',
      '..222222211111111001112100111123312122212112201212222223332000..',
      '..222222222111110112121101211122121222112122212212112223332200..',
      '..222222222112111122122122111111212211122112222212222233222220..',
      '..222221221121110111122222111111111111212122211222222233112233..',
      '...2222111121100111111212001111111022122222211121222233001132...',
      '...2221121211111110101210011122100131211112101111122320011111...',
      '...2211222231111001101200011121100131112121012222121000121111...',
      '...2121122221111001112011010001001110012100223112201101211111...',
      '....12222211111111111001100011002111112111112211100110200121....',
      '....22221001221111111111100011123101001121112210101102000222....',
      '.....222100211111111111111111012101300121221111101000000122.....',
      '.....222001101111101111100111100002201011010201000010001112.....',
      '......2210121011101111100111110100101110010220101011011111......',
      '......2211120221001211101010001101201000101010010101001111......',
      '.......23122222101200011101110111221100101010001000000011.......',
      '........122222211011222001110000001000110100010010000001........',
      '.........2222221001111201011010000100100100011030000000.........',
      '..........22232001001120000010011221100000001011000000..........',
      '...........221111110000122200001220000010000000110000...........',
      '............0001011100001200021020000010000000011000............',
      '.............02210001000110032000000000000000000113.............',
      '..............201100100000000000000133000000000011..............',
      '...............1010010000000000000001000000000000...............',
      '.................110010010100000000001300000000.................',
      '...................01101013100000000000000000...................',
      '.....................0000010000000000000000.....................',
      '.........................30000000000000.........................',
      '................................................................',
      '................................................................',
    ] },
    enceladus: { tones: ['#666a6f', '#89949a', '#a6a7aa', '#b6b9bf'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................33333333333333.........................',
      '.....................3333333333333333333333.....................',
      '...................33333333333333333333322333...................',
      '.................333333333333333333333333333321.................',
      '...............0333333333333333333333332322233211...............',
      '..............032333333333333333333333322222210111..............',
      '.............03323333333333333333333332322221110111.............',
      '............0222333333323333333333333322222211000111............',
      '...........022222333333323333333333332322221110000111...........',
      '..........02221222233322322333333333332232211101000111..........',
      '.........0222212222332332233333333332233222211010000111.........',
      '........022222122222222322333333333322332221111000000111........',
      '.......02222222222222222323333333333223332221100000000111.......',
      '......0022222222222222223323333333332333322211100000000111......',
      '......0222222222222222222232233333333333331211100000000011......',
      '.....022222222222222222222223333333333233311110000000000011.....',
      '.....022222222222222222222223323333332332221111000000000001.....',
      '....02222222222222212223222232322323333123122110000000000000....',
      '....02222221222222112222222322233322233123122110000000000000....',
      '...0022222221222221122222222223333232333222121100000000000000...',
      '...0022222221222221122222122222333233322322211100000000000000...',
      '...0222222222222221122211222223233233332222211110000000000000...',
      '...0222222222222221122122222222322231113332211100000000000000...',
      '..012222222222222212212222222222222313123322211110000000000000..',
      '..012222222222222212222222222222222323323222122100000000000000..',
      '..022222222222222112222222222222222323333222221111000000000000..',
      '..022222222222222122222222222222222233333223112111000000000000..',
      '..022222222222221222222222222222222233332321121101000000000000..',
      '..022222222222221122222222222222222223323222221110000000000000..',
      '..122222222222221112222222222222222223222223211110000000000000..',
      '..122222222222222122222222222222222222212132221110000000000000..',
      '..122222222222222122222222222222222222221222211110000000000000..',
      '..122222222222222122222222222222222221221222211110000000000000..',
      '..122222222222222122222222222222222222122222221110000000000000..',
      '..022222222222222222222222222222222222212222211110000000000000..',
      '..022222222222232222222222222222222222211211110110000000000000..',
      '..022222222222322222222222222222222222211212111000000000000000..',
      '...2222222222232222222222222222222222221122211100000000000000...',
      '...1222222222233222222222222222222222221122111000000000000000...',
      '...1222222222232212222222222222222222221122111100000000000000...',
      '...2222222222233211232222222222222222221122111000000000000000...',
      '....22222222222222112222222222222222222211211110000000000000....',
      '....22222222222222111122212222222222222112121110000000000000....',
      '.....222222222323221122211222211222222211222111100000000000.....',
      '.....222222222222321122222221112222322222221111000000000000.....',
      '......2222222222233212222222111222332122222111000000000000......',
      '......3232333222233212222232212222331221212111000000000000......',
      '.......32222222233322122222221222322233212111100000000000.......',
      '........333222222332222222223112333323321211110000000000........',
      '.........3332222323322222322331123332233111110000000000.........',
      '..........33322233332222232233312333312321111000000000..........',
      '...........332223333322333332333133332122210000000000...........',
      '............3332333332333333323333333312211000000000............',
      '.............33233333333333332333313332122100000000.............',
      '..............332333333333333323331133311110000000..............',
      '...............3233333333333332333313332100000000...............',
      '.................333333333333332333113320000000.................',
      '...................33333333333323332211100000...................',
      '.....................3333333332323331111000.....................',
      '.........................33333333333221.........................',
      '................................................................',
      '................................................................',
    ] },
    tethys: { tones: ['#868686', '#9e9e9e', '#aaaaaa', '#bebebe'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................00000003333333.........................',
      '.....................3221000100033333333222.....................',
      '...................00002101113100300000222222...................',
      '.................000000122010021000000022222222.................',
      '...............0110031111211321102222100321322222...............',
      '..............011233332233331112323312301331122222..............',
      '.............01211232223331233322222100100221222222.............',
      '............1122111222223331233332333113213222332222............',
      '...........113322122222232222222322233123112213323222...........',
      '..........11113333223323113322223332333233131313222322..........',
      '.........1122333322232333223322232313331132133132311111.........',
      '........132123333232232123322222222112221332323132111111........',
      '.......22123100113221212332323233232233122333321212331111.......',
      '......2332222131111133233232223232331133221331121321121111......',
      '......2213232313333211311323323221232112221332122211120111......',
      '.....322212122232211222233233322221233322212121112321110111.....',
      '.....222221122212212221322222232222323332221221112121001111.....',
      '....33321123323112222221223332222222113322230022221113031111....',
      '....22222222111222222222232222232222111321333111121311011111....',
      '...3322222211221232222232332223232221122312223121211111111333...',
      '...3222121132213222322223233223222332112222111221211112110333...',
      '...2111221212222111222222222322222233211231221121121121120033...',
      '...1122221222121222122222223222222233112122222211111112210033...',
      '..111132111111222221122222232222123222123122222122111211100000..',
      '..211111111111111111112122222222112222122222211212111121111000..',
      '..221111111111111111121122322222212223222221122111211121111000..',
      '..111221111111111111111222221122223222122332221111211111110100..',
      '..111111111111111111112222211222222333111333221111111111110100..',
      '..111111111111111111111222221222222223211132231111111111101110..',
      '..111111111111111111111222211222222222211111121111111011221030..',
      '..111111111111111111111222211222211123222212121111032010230022..',
      '..111111111111111111122222222221211112122212121111022110020021..',
      '..111111111111111111122211111212122121122212121111001111010011..',
      '..111111111111111111212211112112112222111212111111111111111000..',
      '..111111111112211222222211112212221222121111111111111111110110..',
      '..111111111121111221222121221112112222112111111111111111111010..',
      '..111111111111111212212122111111121222111111111111111111101001..',
      '...2111111111222221112211111111221211211111111111111111110221...',
      '...2111112212122212111211122121121221221111111111111111111001...',
      '...2111112122122112222222222222222111112111111111111111111111...',
      '...2121211221222121222122111122221211222111111112111111111111...',
      '....22211111221111122221212212222121121222111111121111111111....',
      '....21111122221112222222212212212212211122111111221111111211....',
      '.....221121122111222222222222121222222121111121112111121123.....',
      '.....211221122211222222122222221222122221121211111111121123.....',
      '......2211111221122222212221222112221222122111111111221022......',
      '......2212111221111222222221122222222222111211111112121022......',
      '.......21121122111122222222112222222222211211121211212223.......',
      '........122111222122222222212222222222221121111211222222........',
      '.........2221121212222222222222222222222121212221212222.........',
      '..........22222212222222222222222222222221221122221122..........',
      '...........222221222222222222222222222222221222222122...........',
      '............2222222222222222222232222222222122222222............',
      '.............22222222221122222222222222222222222232.............',
      '..............222222222222222222222222222222222322..............',
      '...............2222222222222222222222232222332233...............',
      '.................222222222222222223223223333222.................',
      '...................22222222222222223223333223...................',
      '.....................2222222222222233333332.....................',
      '.........................22222222333333.........................',
      '................................................................',
      '................................................................',
    ] },
    dione: { tones: ['#717171', '#8d8d8d', '#a0a0a0', '#c2c2c2'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................33333111110000.........................',
      '.....................3333333332221100000000.....................',
      '...................33333333333322222310000000...................',
      '.................333333333333333222112100000000.................',
      '...............3333333333333322223332111100000000...............',
      '..............333333333333333333311222231111000000..............',
      '.............33333333333333333332333222221111000000.............',
      '............3333333333333333333233232222221111000000............',
      '...........333333333333333333333322222222221111000000...........',
      '..........33333333333333333333223332333221211111000000..........',
      '.........3333223333323222233333323322123212111111000000.........',
      '........333322222232333233332232222322122121212211100000........',
      '.......33332222222223333323222323222212222211212111000000.......',
      '......3332222222232222222332332223222122222222121110000000......',
      '......3322222222322222332322222222222222222222211101000000......',
      '.....322222222222222232222222222222222222212222211203000000.....',
      '.....322222222222222222332322222222322332221212211210100000.....',
      '....32222121112222222223222222222232222222232211111110000000....',
      '....32111111122122222222222222222222222222211211111110000000....',
      '...2211111111111222222222222222222222222222221211111110000000...',
      '...2111111111111122222222222222222222222221111211111110000000...',
      '...1111111111111121122222222222222233222221211211111111000000...',
      '...1100001101111121222212222222222222222221231111113111100000...',
      '..110000010100111111111122222222222222211212211111111111100000..',
      '..100000000001111111111222222222222222222221111111111111100000..',
      '..100000000101011111112222222222222222222221211111111111110000..',
      '..010000000100111111122222222222222222222222111111111111100000..',
      '..110000000011111111121122222222222222222212212111111111110000..',
      '..000000000011001111111112222222222222222221211211111111110000..',
      '..000000000001011111111222222222222222222212212111211111111000..',
      '..100000000010111111111211212222222222212122211212111111111100..',
      '..100000000010111111111122212222222222221222222121111111111100..',
      '..001000000001111111111121222222222222222222222211111111111110..',
      '..301000001001111111111111122222222222222222111211121111111110..',
      '..311000011011111111111111122222222222222222112111211111111111..',
      '..221100011011111111111111122222222222222222221212211111111111..',
      '..121101001011111111111111122222222222222222221211211111111111..',
      '...1211110101111111111112122222222222222222222221121111111111...',
      '...0222110001011111111112222222222222222222222222221111111111...',
      '...0112210010111111111112222222222222222222222222121111111111...',
      '...1112111011111111111112222222222222222222222222111111111111...',
      '....11111111111111111111222222222222222222222222212111111111....',
      '....11111111111111111112222222222222222222222122112111112111....',
      '.....111111111111111112112222222222222222222212222211112111.....',
      '.....111111111111111112122222222222222222222222222211122221.....',
      '......1111111111111111222222222222222222222222222222122222......',
      '......1111111111111111122222222222222222222222222222222222......',
      '.......11111111111121222222222222222222222222222222222222.......',
      '........111111111112222222222222222222222222222222222223........',
      '.........1111111111111122222222222222222222222222222222.........',
      '..........21111111222122222222222222222222222222222222..........',
      '...........221222212222222222222222222222222222222222...........',
      '............2222222222222222222222222222222222222222............',
      '.............22222222222222222222222222222222222222.............',
      '..............222222222222222222222222222222222323..............',
      '...............2222222222222222222222222222222333...............',
      '.................222222222222233333333323333333.................',
      '...................22222222222333333333333333...................',
      '.....................3333333333333333333333.....................',
      '.........................33333333333333.........................',
      '................................................................',
      '................................................................',
    ] },
    rhea: { tones: ['#656568', '#918d8a', '#9f9b9a', '#b1aeb0', '#d4d0d3'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................00000000000000.........................',
      '.....................0000000000000000000000.....................',
      '...................00000000000000000000000000...................',
      '.................000000000000000000000011120000.................',
      '...............0000000000000000000001112233221100...............',
      '..............000000000000000001111100112233211111..............',
      '.............00000000000110010110011112123331111110.............',
      '............0000000000000000011101112112123332210001............',
      '...........000000000000011112211111122112333333232121...........',
      '..........00000000000110111121111211122221333333332211..........',
      '.........0000000000111111111112221112112112333333322211.........',
      '........000000000021111111112221222221111232333333332111........',
      '.......00000000011122122112211111122222222224333333322221.......',
      '......0000000001111221112221111121222211123333333333222212......',
      '......0000000011111122221121122222222111123333333333322222......',
      '.....000000000111112322112211221112121111323333333333222222.....',
      '.....000000101111123111212112111111222111223333333333332211.....',
      '....00000001121112311222211121222111222122233333333333321222....',
      '....00000010211122112121122221111112221112233333333333322112....',
      '...0000000111212222222111111112221122111222333333333333212221...',
      '...0000001111221122222222111222121121122223333332233333222221...',
      '...0000010111111332222221111221112122222222333333233332111221...',
      '...0000001122222311222112211111111222122222333333233333211222...',
      '..000000111222222122111221112111112212222233333333333322222221..',
      '..000001112222222221122112112121111122333333333332333321122221..',
      '..000001223223322212221111122222133323333333333332333321222211..',
      '..000011222323312222212211222222232113332233333332333222222111..',
      '..000111313222122322212112211121221123322233333333333322222111..',
      '..000113123333333222222222111111221222222233333332333222222111..',
      '..001213233333333222221121111111111222222223333332233222222211..',
      '..000123122332322222221121111111111222122222333332322222232111..',
      '..000112123322332222221111111111112222211122333323322222232211..',
      '..000022233322222222211111111111111122111122233323322112322211..',
      '..000022333222222222222211111111111221111222333223222112322211..',
      '..001122233332222222222211111111111211112333333222111112322111..',
      '..001112223232222222222212111112211111122233332222112112222111..',
      '..001122233322222222222122111222111111112233322222112111222111..',
      '...0112222332222222221212211112111111121222332222111111222211...',
      '...0112223332222222211121112211111111121222222222111111222111...',
      '...0022233232222222111111111111111111111232222211111111222111...',
      '...0022232333322221211111111111111111112322211121211112122111...',
      '....02232332332221221111111111111111111232211111112222212211....',
      '....22222322232222221112111111111111111222112111111111112111....',
      '.....213332333232222221211111111111112221112211111111112211.....',
      '.....122332332232222221111111111111222111112211111111122111.....',
      '......2233333332222222112111111222222221112111111121112211......',
      '......2333233333222222222211122222212211111111111211112111......',
      '.......22332333322222222222222222222111111111111211111211.......',
      '........333233322332222222222222212111111111111221111211........',
      '.........3333333332223222222222211111111111111211111221.........',
      '..........33333333233333222222211111111111111221112221..........',
      '...........333333322332222222111111111111111111111221...........',
      '............3333332222222222211111211111111111111222............',
      '.............33333323322222222111122221111111111222.............',
      '..............333323333222222222122211111111111222..............',
      '...............3333333322322222222221111111111222...............',
      '.................333333332222222222211111111112.................',
      '...................33333332222222222222121222...................',
      '.....................3333333222222222222222.....................',
      '.........................33333222222222.........................',
      '................................................................',
      '................................................................',
    ] },
    titan: { tones: ['#b08b53', '#baa757', '#caa457'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................00000000000000.........................',
      '.....................0000000000000000000000.....................',
      '...................00000022222222222000000000...................',
      '.................000022222222222222222222000000.................',
      '...............0002222222222222222222222222000000...............',
      '..............022222222222222222222222222222220000..............',
      '.............22222222222222222222222222222222220000.............',
      '............2222222222222222222222222222222222222000............',
      '...........222222222222222222222222222222222222222000...........',
      '..........22222222222222222222222222222222222222222200..........',
      '.........2222222222222222222222222222222222222222222210.........',
      '........222222222222222222222222222222222222222222222110........',
      '.......22222222222222222222222222222222222222222222222110.......',
      '......2222222222222222222222222222222222222222222222222110......',
      '......2222222222222222222222222222222222222222222222222220......',
      '.....222222222222222222222222222221112222222222222222222210.....',
      '.....222222222222222222222222221111111222222222222222222221.....',
      '....22222222222222222222222221111111111222222222222222222221....',
      '....22222222222222222222211111111111111122222222222222222222....',
      '...2222222222222222222211111111111111112122222222222222222221...',
      '...2222222222222222222111111111111111111112222222222222222221...',
      '...2222222222222222211111111111111111111111222222222222222222...',
      '...2222222222222221111111111111111111111111122222222222222222...',
      '..222222222222222111111111111111111111111111122222222222222222..',
      '..222222222222221111111111111111111111111111112222222222222222..',
      '..222222222222111111111111111111111111111111111122222222222222..',
      '..222222222221111111111111111111111111111111111112222222222222..',
      '..222222222221111111111111111111111111111111111111222222222222..',
      '..222222222211111111111111111111111111111111111111122222222222..',
      '..222222221111111111111111111111111111111111111111122222222222..',
      '..222222221211111111111111111111111111111111111111111222222222..',
      '..222222222211111111111111111111111111111111111111111122222222..',
      '..222222222111111111111111111111111111111111111111111112222222..',
      '..222222222111111111111111111111111111111111111111111112222222..',
      '..222222221111111111111111111111111111111111111111111112222222..',
      '..222221121111111111111111111111111111111111111111111111222222..',
      '..222221111111111111111111111111111111111111111111111112222222..',
      '...2222222111111111111111111111111111111111111111111122222222...',
      '...2112221111111111111111111111111111111111111111111122222222...',
      '...2121122211111111111111111111111111111111111111111222222222...',
      '...1121111111111111111111111111111111111111111111111222222222...',
      '....21111111111111111111111111111111111111111111111122222222....',
      '....11111111111111111111111111111111111111111111111222222222....',
      '.....111111111111111111111111111111111111111111111222222222.....',
      '.....111111111111111111111111111111111111111111111122222222.....',
      '......1111111111111111111111111111111111111111111112222222......',
      '......1111111111111111111111111111111111111111111122222222......',
      '.......11111111111111111111111111111111111111111122222222.......',
      '........111111111111111111111111111111111111111121222222........',
      '.........0001111111111111111111111111111111111122112222.........',
      '..........00000111111111111111111111111111111122111122..........',
      '...........000011111111111111111111111111111112211122...........',
      '............0000001111111111111111111111111111122122............',
      '.............00000000011111111111111111111121111122.............',
      '..............000000000001111111111111111111111111..............',
      '...............0000000000000000001111111111111122...............',
      '.................000000000000000000000001011011.................',
      '...................00000000000000000000000000...................',
      '.....................0000000000000000000000.....................',
      '.........................00000000000000.........................',
      '................................................................',
      '................................................................',
    ] },
    iapetus: { tones: ['#3f3d2f', '#868577', '#b4b4a8', '#d7d8d4'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................33333333333333.........................',
      '.....................3333333333333333333333.....................',
      '...................23333333333333333333333333...................',
      '.................222333323333333333333333333333.................',
      '...............1222233323333333333333333333333333...............',
      '..............122222322333333333333333333333333333..............',
      '.............01222222323333333333322333333333333322.............',
      '............0112222223333333333222222233333333333333............',
      '...........011112222223323333332223222333333333333321...........',
      '..........01112122222222223333222222222233233333333212..........',
      '.........0011121112222223333332222222322323233333323222.........',
      '........001111122222222233323322222222223332223333222231........',
      '.......00001111122222222232333222222221233222233332222310.......',
      '......0000111111112222322223333222221121122222222322221000......',
      '......0000111111122222233223233222233231122332211322221000......',
      '.....000011111122222222222223223323332222211121112232200000.....',
      '.....000001111121222222222323222223223311110111222221210000.....',
      '....00000111111111222232222222232223231011011121111211100000....',
      '....00000111111111221222222222332221311200000000000000000000....',
      '...0000000111111111012222222322232211112100000001001100000000...',
      '...0000000111111121012222322222221221221210000000111000000000...',
      '...0000000111111222112222222222222131222211000011111000000000...',
      '...0000000111112112211221222222312122222121010011110100000000...',
      '..000000011112222212112111222222111112112110100000001000000000..',
      '..000000001112121212112111222222222111111101001000000000000000..',
      '..000000000112212122121112222222222321111010111111110000000000..',
      '..000000000111211222112222222222222220012100100011110000000000..',
      '..000000001111221212122222222222222122122111111110000000000000..',
      '..000000000111111211122222122222321122111212221111000000000000..',
      '..000000000111111111122222212222112122111222111111000000000000..',
      '..000000000111111211222222212211111222323221111111011000000000..',
      '..000000000111112111212222112112212233332121132211000000000000..',
      '..000000001011111112122222222221222322221221332210100000000000..',
      '..000000000011111122222221112211222322222212222211011000000000..',
      '..000000001011111111221222112222222232221122233221211000000000..',
      '..000000001011111122221122222122223223221111223222111101000000..',
      '..000000001011111122222212111222222222212222223322123210000000..',
      '...0000000000011111212111222222222223222222222222212221100000...',
      '...0000000000111111212222222221212222232222111221121221110000...',
      '...0000000000111111212222222211111222222231122232233321100000...',
      '...0000000000111111122222222222221223332111322322223321100000...',
      '....00000000011111222222222222222122333332223323332222210000....',
      '....00000000001111222222222222222212323233333223322211210000....',
      '.....000000000112122222222232223221232322333333332212110000.....',
      '.....000000000111222222222233323322133332233333333212101000.....',
      '......0000000001122222222333333233213333323333333331120000......',
      '......0000000001113222222233333333313333323333333333110000......',
      '.......00000000111222222222233333322233333333333333331000.......',
      '........000000001022222222223333323223333333333333332100........',
      '.........0000000002222222222233333323333323333333333210.........',
      '..........00000000032222223333333313333332333333333321..........',
      '...........000000000222323333333331333333333333333321...........',
      '............0000000023232333333322233333333333333332............',
      '.............00000000123322333332333333333333333332.............',
      '..............000000001333233333333333333333333333..............',
      '...............0000000011233233333333333333333333...............',
      '.................000000012222233333333333333333.................',
      '...................00000012222223333333333333...................',
      '.....................0000101222223333333333.....................',
      '.........................10012222333333.........................',
      '................................................................',
      '................................................................',
    ] },
    miranda: { tones: ['#717171', '#989898', '#b7b7b7', '#e3e3e3'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................22222222122112.........................',
      '.....................2222212121112221112222.....................',
      '...................22222111121112222111222223...................',
      '.................223322212211111111322221233333.................',
      '...............1113323222222221222122222212333332...............',
      '..............111333222211122112222222222223323322..............',
      '.............11333332222222222112212211321123223322.............',
      '............1011333332222222221111221122221222233232............',
      '...........001132333232222211112111222322211222332222...........',
      '..........11101322233223222121122111222112222311322222..........',
      '.........1100123222232222222112222111222122223222222222.........',
      '........001122222222222222222221122112221222222322122221........',
      '.......00122222133222322222222211122122122222223221222211.......',
      '......0101122212322122232222221112221222222223222212222111......',
      '......1001122112221111223222222121211222112222211123321212......',
      '.....100211212222122111222223122212112211121222111123221211.....',
      '.....002211112222222211222122111311112121111121112113321112.....',
      '....00111111222112222222212121122111111112221211121212221211....',
      '....00000011222222222222111121121221212121212110202212221211....',
      '...0000000111122222222221111111122212122222111102023211121101...',
      '...0000000000122222222211121222111212222221211101022121111101...',
      '...0000000000122222222112221222111212222221111111112231111111...',
      '...0000001000022222222111211111111212222121111011112232001111...',
      '..000000010000111222221112111111211222221111110011123231011111..',
      '..000000001001111222222112111122211221112111110012222221111110..',
      '..000000000101111222221111111122111222212111111112122212111110..',
      '..000000000000122222222111111211211122112211121012111112011110..',
      '..000000001001122222222111111212111111011221121012101112011010..',
      '..000000001111112222222111112221111001011011120001100111001010..',
      '..000001011221112222221111111111110100011101210011101110000011..',
      '..100001112223212322221111100111111000001101110011100110000110..',
      '..100001221222222232222111001111100111100010110011110100000000..',
      '..200001121221211222222111011111000110110001111110110101100010..',
      '..200000011222110122222212111001200000111101101110110101000110..',
      '..220000002322110121122211211210221000101211110111101000000010..',
      '..320010000322111221111111211220122110110232000010110010000011..',
      '..320101000221100221111111211221013322111221110001110110100111..',
      '...2001101121110112222200111111211333211112211000101011100011...',
      '...2001211222111112222200112211110133322111220001011011000011...',
      '...2312321222111012222220023221110013333311100011011111001022...',
      '...2312332221111012222221122222122012333331000122011111011112...',
      '....21232222211110222222222221122221233333201032101111101111....',
      '....21132222210110233332222212221122123333321122011211101121....',
      '.....002222211011023322222212232212211233333232110132111112.....',
      '.....001112100011012323323222222121210123333320001320011112.....',
      '......1111100000111222222223121222112101233200002320012223......',
      '......1131111001111122223333121122211101122000023210122322......',
      '.......13111101001112333333322111132211110000013211012323.......',
      '........121112111212333333332222112211110000013211103323........',
      '.........2112311112133333333232111211111000002221121223.........',
      '..........11122111111222332222222112211100000232111222..........',
      '...........121212112123332222233322210000000033210230...........',
      '............3113122212333333322333002110000112220130............',
      '.............33322221233333222222102311100101132221.............',
      '..............333222233333323222211101111110123221..............',
      '...............3322233333323333331220111111011201...............',
      '.................332333333333333332210002210000.................',
      '...................23333333333333331100132111...................',
      '.....................3333333333333112001133.....................',
      '.........................33322322132200.........................',
      '................................................................',
      '................................................................',
    ] },
    ariel: { tones: ['#757578', '#959592', '#aeaeab', '#e5e5e1', '#ffffff'], edge: 0, grid: [
      '................................................................',
      '................................................................',
      '.........................00000000000000.........................',
      '.....................0000000000000000000000.....................',
      '...................11110000000000000000000000...................',
      '.................111110010000000000000000000000.................',
      '...............2111111010000001000000000000000000...............',
      '..............223322122442100010000000000000000000..............',
      '.............22223323341212000000000000000000000000.............',
      '............2222112222221120200000000000000000000000............',
      '...........221111122222222202200340000000000000000000...........',
      '..........21111111111111222012333300000000000000000000..........',
      '.........1111111111221221122114443000000000000000000000.........',
      '........111111111122212222111114440000000000000000000000........',
      '.......11111111111112212212111124440000000000000000000000.......',
      '......1111111111111111111111201124444000000000000000000000......',
      '......1111111111111111111221220114444400000000000000000000......',
      '.....111111111111112221111111001114444000000000000000000000.....',
      '.....111111111111111121111112201111444000000000000000000000.....',
      '....11111111111111211121111221111111440000000000000000000000....',
      '....11111111111112211111111111114111140000000000000000000000....',
      '...1111111111111112111111111121112111100000000000000000000000...',
      '...1111111111111111111111111211122111100000000000000000000000...',
      '...1111111111111112111222112021122111100000000000000000000000...',
      '...1111111111111221112121211201122211100000000000000000000000...',
      '..111111122111112111111121211221122111000000000000000000000000..',
      '..111111122111211111111111111021111111000000000000000000000000..',
      '..111111122112211112111121112012111111000000000000000000000000..',
      '..111111122212111222121211121121111111000000000000000000000000..',
      '..111111121121111122112121111111111111000000000000000000000000..',
      '..111111111211221121111111111111111111000000000000000000000000..',
      '..111111111122211111111111101110114111000000000000000000000000..',
      '..111111111211111111111111010112014111000000000000000000000000..',
      '..111111112211212122111101010102111111000000000000000000000000..',
      '..111111112221121111001110020110111111000000000000000000000000..',
      '..111111122221211111101011112000111111000000000000000000000000..',
      '..111111112222111111110111100200111111000000000000000000000000..',
      '..111111111222111111111110100101111111000000000000000000000000..',
      '..111111221222211111111110101100111111000000000000000000000000..',
      '...1111222122221111111221120002001111100000000000000000000000...',
      '...1112222222211111111122120000201111100000000000000000000000...',
      '...1111221122211111111121120002211111100000000000000000000000...',
      '...1111221111211111111011200100211111100000000000000000000000...',
      '....11112111221111111001210111022111110000000000000000000000....',
      '....11111211222211121101200000114111110000000000000000000000....',
      '.....111112112222122220120111111111111000000000000000000000.....',
      '.....111122211222232201120012211111111000000000000000000000.....',
      '......1111222122333320121111201011111100000000000000000000......',
      '......1111112113333330210011000001111100000000000000000000......',
      '.......11111112232333330111100000111110000000000000000000.......',
      '........111111112333323111100001111111000000000000000000........',
      '.........1111101123332221112100011111400000000000000000.........',
      '..........11110011222221101211000111144000000000000000..........',
      '...........111111112211100012100011114400000000000000...........',
      '............1000111211100000101011111440000000000000............',
      '.............11211112111001000000111144000000000000.............',
      '..............221112100101100000001111400000000000..............',
      '...............2222210000100000000111110000000000...............',
      '.................222101001000000000121100000000.................',
      '...................33221110000000002411000000...................',
      '.....................3333220002220222110000.....................',
      '.........................33304422222211.........................',
      '................................................................',
      '................................................................',
    ] },
    umbriel: { tones: ['#373737', '#4f4f4f', '#676767', '#828282'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................22223222210000.........................',
      '.....................1122121222222100000000.....................',
      '...................11111111222211211000000000...................',
      '.................110111111122201221220200100000.................',
      '...............1111100011122200222222211100000000...............',
      '..............111111100001111111122321211000000000..............',
      '.............11111111000011101111222222110000000000.............',
      '............1111111111110110011122122210000000000000............',
      '...........111111111111111110110111122111001310000000...........',
      '..........11111111111111111111101112211102011111000000..........',
      '.........1111111111111111111111111111110231110110000000.........',
      '........111111111111111101111111111111111222011000000000........',
      '.......11111111111111101011111111212111112111100000000000.......',
      '......1111111111111111011111111112212111211110000000000000......',
      '......1111111111111101111111211122212111112100000000000000......',
      '.....111111111111110111111112111122111121121000000000000000.....',
      '.....121111111110100001011222112221211221112100000000000000.....',
      '....11221111110011000000112211221122112122222000000000000000....',
      '....11211111110011111101011212111121122122212011000000000000....',
      '...1111111111010001111111111211112211221222111100000000000000...',
      '...1111111111011000001111111212112112222222211000000000000000...',
      '...1111111100011000111121111221111112222222211000000000000000...',
      '...1111110000000000112211121211111112222212211100000000000000...',
      '..111111100000000011122211211111111221221222110100000000000000..',
      '..111111100000000001110112111111121222121222200100000000000000..',
      '..111222111100000011110111111111122122211222200000000000000000..',
      '..112222211110000011110111011111121222213222001100000000000000..',
      '..112222111110000011111110011221112222112222011110000000000000..',
      '..121222111100000011111100011222222222212112111110000000000000..',
      '..112221111100001001111110111222222232221112100100000000000000..',
      '..222211111100011001111101111122222222221122101100000000000000..',
      '..221221111100100011111101111122222222222122211100000000000000..',
      '..212121111101000011111111111122222222222222110000000000000000..',
      '..212121111010000011211111111122111222122221010000000000000000..',
      '..222212111100000111211111111122111122122211011000000000000000..',
      '..122222111000000111111101111221112121222201101010000000000000..',
      '..121121111100000100111101111211112211122102101010000000000000..',
      '...2121111110000000011111111121111122111221210010000000000000...',
      '...2112211110000011111111111221111212111222110010000000000000...',
      '...1122121110000110000011111122211122211221210000000000000000...',
      '...1121111111011000000011111122121211111221110000000000000000...',
      '....22211111100000000011111112211121011112220000000000000000....',
      '....22211111110000010011111222001120122101320000000000000000....',
      '.....222111111011001001111222101111012101123000000000000000.....',
      '.....222111111110001001121222211111111111130000000000000000.....',
      '......2111111110000000111221121121211121122000000000000000......',
      '......2211221110000011112211222222121121111000000000000000......',
      '.......22122211100000101121112212212111100100000000000000.......',
      '........212222110110001111222112222111110000000000000000........',
      '.........2222111111001111122212222111111000011000000000.........',
      '..........22211111111112212211222111100100001100000000..........',
      '...........222222211112221212223211111010000000000000...........',
      '............2222211111212221222321110100000000000000............',
      '.............21111111111211221331111100000000000000.............',
      '..............211111111100121222111100000000000000..............',
      '...............1111110010111211111011000000000000...............',
      '.................111112100111111000000000000000.................',
      '...................11211011110101000000000000...................',
      '.....................1201101000011000000000.....................',
      '.........................10100111100000.........................',
      '................................................................',
      '................................................................',
    ] },
    titania: { tones: ['#75696e', '#a0958d', '#beb2a7', '#f1e3d5', '#fffffd'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................22222222222222.........................',
      '.....................2222222222222222222111.....................',
      '...................22222222222221222222211111...................',
      '.................222222222222222212222222211111.................',
      '...............2222222222222222222222222211111110...............',
      '..............222222222222222222222222222211111100..............',
      '.............22222222222222222222222222222121111100.............',
      '............2222222222222222222222222222222211111000............',
      '...........222222222222222222222222222232222111110010...........',
      '..........22222222222222222222222222222232222211101100..........',
      '.........2222222222222222222211122222332222222221011000.........',
      '........222222222222112222222222222222222222222221010000........',
      '.......21122222222222122222222222222222222222222211010000.......',
      '......1121222222111112222222222233233232222222221110010000......',
      '......1221122222111112211121112233333332222222221111000000......',
      '.....122111112111111111111122122333333322222221121111000000.....',
      '.....121111111111111111111111222233333222222111122111000000.....',
      '....11111111111111111111111222222332222222111111111111000000....',
      '....11111111111111111111112222222222112221111112111111000000....',
      '...1111122111111111111111112222222211112211111121111111000000...',
      '...1111122111111111222222111121112212112211111111111111000000...',
      '...1111221111111111222222111111111112222111111111111111000000...',
      '...1111111111111112222322111111111112222212111111111111000000...',
      '..111111111111111122223221111112111112222212211111111110000000..',
      '..111111111111111121122211111121111122222111111111110100000000..',
      '..111111111111111111122211111111122122222211111121110000000000..',
      '..111111111111111111112211111111122222222222111222210000000000..',
      '..111111111111111111111111111111122222222222112221111000000000..',
      '..111111111111111111111111111111112222222222111121111010000000..',
      '..111111112111111111111111111111112222222321112111111010000000..',
      '..111111112211111111111111111111111221233211122111110110000000..',
      '..111111111111221111111111111111111111233211111211111110000000..',
      '..111111111111221111111111111111111111222211111112211110000000..',
      '..111111111111111111112112222111111112222111111101222100000000..',
      '..111111111111111111121122222211112222221111111100011200000000..',
      '..111111111111111111211112332111122222221111111110014400000000..',
      '..100011111111111111222212222111112222122111111110012400000000..',
      '...1001111112111111122222222211112111111111011110000121000000...',
      '...1001111112211111112222222111111111111111011100000010000000...',
      '...1101111112212111111121122211112211111111111101000000000000...',
      '...1111000111221111111111122222112211111111111011110000000000...',
      '....11100111112221111111112322221111111111111101110000000000....',
      '....11110111112111111111112332222112111111111111110000000000....',
      '.....211111111111111111111222222222211111111111111000000000.....',
      '.....221111111111111111222222222233212221221111100000000000.....',
      '......2111111111111122222222222222221221121111100000000000......',
      '......1210001111111122222233222222222212221111000000000000......',
      '.......11011111111112233323332212222221111112100010000000.......',
      '........111111111111123333333222122222211112210111000000........',
      '.........1111111111112333333332211122221112111111000000.........',
      '..........11111111112123333333333212221121121000000000..........',
      '...........111221121222333333333321222112122100000000...........',
      '............1112222222233333333332222111111100000000............',
      '.............22222223332332333443333221111100000000.............',
      '..............332223322222223333322211111111100000..............',
      '...............3333322211112222232111221211100000...............',
      '.................333332222122222221223321011000.................',
      '...................33333322222222222221110000...................',
      '.....................3333333333333333221100.....................',
      '.........................33333333333322.........................',
      '................................................................',
      '................................................................',
    ] },
    oberon: { tones: ['#7e6a72', '#9f8e89', '#bdaea5', '#ded0c6', '#fff7ec'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................33332233233333.........................',
      '.....................3333223332233223223221.....................',
      '...................23333333332232222222222310...................',
      '.................222222222222223222222222233101.................',
      '...............2222222222222222222222222222231010...............',
      '..............222222222222222222222222222223320010..............',
      '.............22222222222211122222222222222222210000.............',
      '............2222222321122222222333321222221112110100............',
      '...........222222333221112221122223212212111121110000...........',
      '..........22123323332111111111122222222121111110100000..........',
      '.........2111232223211121111111112222221111111110100000.........',
      '........322112221222222211111111112222222222111110000000........',
      '.......33321121111222222211111111112222222111110001000000.......',
      '......3332111111221122233221111111122222222111110100000000......',
      '......2222111112222233333322211111123321111111111000000000......',
      '.....222211111122223333333332111111123111101010000000000000.....',
      '.....222111111111122333333322211111222111100110110010000000.....',
      '....22211111010111122333332121211122221110111000111100000000....',
      '....22211111100001122222222111221121111110111101111000000000....',
      '...2221111100000111111111111011111211111111111100110000000000...',
      '...2222211100000011111111101001111211111111111100000000000000...',
      '...2222111110000011111110000001012111110111111100000000000000...',
      '...1121111111000011110000010000011111100112110000000000000000...',
      '..111111111101100122100000110000012101012222000001100000000000..',
      '..111111111111111111000001001001012001112222100011100000000000..',
      '..111112210001111111110111111111111011111222110000000000000000..',
      '..111212110000111122221212211121222111111122211000000000000000..',
      '..111211111111111222222222222222222222121123321100000000000000..',
      '..112111111111122222222332222222322222211112221100000000000000..',
      '..111110001111122232002332223333333232222111221110000000000000..',
      '..111110001111122223223323333333332223221111221000000000000000..',
      '..111110000000122223333333333333333333211112221001000000000000..',
      '..111110000000122233333323333333333322111111112011000000000000..',
      '..111111000011122233322223333333333222222111112200000000000000..',
      '..221111001111222222112233333211133323332332111000000000000000..',
      '..111111111112222111111223233200023233333332222112210000000000..',
      '..111111111111121111111122233200112223333321121112100000000000..',
      '...1111210100111001111222222320012333222222111010000000000000...',
      '...1001200000000011112222222220133333322221110000000000000000...',
      '...1111100001100011112222222222333333322211110000000000000000...',
      '...0010000011101111111111122333333332322221100000000000000000...',
      '....11100001111112210111212333333333322222111010001000000000....',
      '....11100233311111110001211233333332222222111011010000000000....',
      '.....121123311111111000122123333333222211100101100000000000.....',
      '.....122112221111110000121112233333222111100010000000000000.....',
      '......1211222211111100111111123333322211100001000000000000......',
      '......1111112211111111111111223333222211100000000000000000......',
      '.......12211111111111111111111233332211111111000000000000.......',
      '........221111221111111111111123333332111111000000000000........',
      '.........2112222111112111111122333333211011110000000000.........',
      '..........21222111112221111112233333200001100000000000..........',
      '...........222222222212111111112333331101110000000000...........',
      '............2222222222122211122222333221111000000000............',
      '.............22222222110012322222333321100000100000.............',
      '..............222222211101333333332321210101111000..............',
      '...............2322211112333333333221222011111100...............',
      '.................332222222233333332211111111111.................',
      '...................33223332333333221111221111...................',
      '.....................2333333332222222222211.....................',
      '.........................33333332222222.........................',
      '................................................................',
      '................................................................',
    ] },
    triton: { tones: ['#997c6f', '#af9f90', '#c4b29a', '#c5beba', '#f5dabb'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................00000000000000.........................',
      '.....................0000000000000000000001.....................',
      '...................00000000000000000000000101...................',
      '.................000000000001111100000000000011.................',
      '...............0000000000111111111110000000001112...............',
      '..............000000000111133111111010000000111112..............',
      '.............00000000001113311111110100000001122111.............',
      '............0000000000011333331111000000000111311122............',
      '...........000000000001133333331110000000001131312222...........',
      '..........00000100000113333333311000000000011113333222..........',
      '.........0000111001113333333333111100011111113333323222.........',
      '........000111111113333333333331111101111111333333332211........',
      '.......00111111113333333333333311111111111113333333322122.......',
      '......0111133313333333333333333333333331333133333333222211......',
      '......1113333333333333333333333333333331333333333322322111......',
      '.....113333333333333333333333333333333333333333333223222222.....',
      '.....333333333333333333333333333333333333333333334322233322.....',
      '....33333333333333333333333333223333333333333333434433442222....',
      '....34433333333333333332333333223333333333332223444334444444....',
      '...3344333323333333333222222233222233333333322222243444444444...',
      '...3443333323333333322222222222222233333222222222224444444444...',
      '...3333333333333332222222221222222223332222212222234444444444...',
      '...3343333333333222222222221233222222222222111223344444444444...',
      '..334433333333232232222222222333332223222222222333444444444444..',
      '..334433333333233322222222233222221232322222223333444444444444..',
      '..333333333333222222222222211222221222222121223333333444444444..',
      '..333333333333222222332211111222221111122111233333333444444444..',
      '..333333333333222222322211111222111112211111233333333333444444..',
      '..333333333333222222222121111111111112111112233222333444444444..',
      '..334333333332222222211122112121111211111122233233333434344444..',
      '..343333333311212222222211221121112211111132333333333333344444..',
      '..333333333311112222221121112221222112122233333333222233334444..',
      '..333333333311111221121111112111222111211122323332222222424444..',
      '..233333333111111221221111111112121112111122223333332222242422..',
      '..233233333111111122211111111111111111111121223333333322212222..',
      '..232233333211001122211111111111111111133221223333333322102222..',
      '..222233333211001122221111111111111111222222111123333322202222..',
      '...2223333332111122111111111111111111111221121111233332221112...',
      '...2233223333211111211111111111111111111122211111223333111100...',
      '...2232222333311111221111111111111111112122211211223324221000...',
      '...2222222333211111122211111111111111112212222122222222221100...',
      '....22222223211111112111111111111111112222111222222222322100....',
      '....22222223311122111111111111111122211111122122112222322110....',
      '.....222222222222211111111111111112111111121222222212234211.....',
      '.....222222222212221111111111111122111111121222221122222221.....',
      '......2222222211111111111111111112111111112111222211222222......',
      '......2222222111111111111111111111111111211112122112222442......',
      '.......22222222221111111111111111111111112111112221122222.......',
      '........222223322111111111111111111111111112222221122222........',
      '.........2222222322221111111111100111111111222221111222.........',
      '..........22223333332211111111100011111111222212110014..........',
      '...........222233333221211111110111011111111111100000...........',
      '............2222233222211111111001011111122211000000............',
      '.............22222222211111111100001111222221100000.............',
      '..............222222221111111110011122122222211100..............',
      '...............2222222111111111011222222222221000...............',
      '.................222222222221222222223333222110.................',
      '...................22222222222222222333322221...................',
      '.....................2244222222222222332222.....................',
      '.........................44222222242222.........................',
      '................................................................',
      '................................................................',
    ] },
    charon: { tones: ['#99755d', '#959392', '#b0afaf', '#c7cacc'], edge: 1, grid: [
      '................................................................',
      '................................................................',
      '.........................00000000000000.........................',
      '.....................0000000000000000000001.....................',
      '...................10000000000000000000002212...................',
      '.................010000000000000000000000001222.................',
      '...............3100000000000000000000000000012233...............',
      '..............211000000000000000000000000011113332..............',
      '.............22111000000000000000000000111111123332.............',
      '............2211111000000000000000000002232111123333............',
      '...........222111111000000000000000000012321112222333...........',
      '..........33221111211100000000001111111112221222233333..........',
      '.........3322211112211101000000112333333222223322333333.........',
      '........332222112212211111100111223333332223333333323333........',
      '.......32222221122222111111111122222232332323333222223333.......',
      '......3222222222112232221111121122222223322222222222233333......',
      '......2222222221112223221111122132223232322222222322233333......',
      '.....222232221111122223322222233323333233222222323223333333.....',
      '.....222232221111122223322232233333332333333322333233332233.....',
      '....22222222211112222233223333233222333333333333333233333333....',
      '....22222222211122232233233333333333333333333233333233333333....',
      '...2322322211222222323312233332233333333333222233333333333333...',
      '...2222221111222222222211233332222233333332222233333333233333...',
      '...2222221111222222222111222233222233333332222222233333323333...',
      '...2222222222112222221112222333232232332222222112233333333333...',
      '..223222322211222222221112333332322222212332221112333333333333..',
      '..223333322222222223332222322232222222112332332222332222233333..',
      '..223333332222222233322222222232222222112222222222332222223333..',
      '..333333332222222233232211122222222211211222222333322222222333..',
      '..333333332233322222222111112223221222211112222233122222222233..',
      '..333333333332233222221110111222121122222222222231122222222223..',
      '..323332233332233221111100011121211222222221232211322222222222..',
      '..323332123333322311121001111122222232222211122222222222222222..',
      '..333321212333333221121110111112122233211121112222222222222222..',
      '..332321113333333221111111111111112233111111112212222222222222..',
      '..322223333333222112111111112211123333111111111211222222222222..',
      '..322233333322322222111111112211223322222222321111122222222222..',
      '..222222222223322222111111112211113332133112211111112222222222..',
      '..231121222222222222111111233212122222111111111111111222222222..',
      '...2211111111122222221112223333321111111111111111111112222222...',
      '...3211133332233332221111112322211111111111111111111111222222...',
      '...3323333332332311211111112322211111111111111111111111122222...',
      '...2333322223332121111111111212111211111111111111111111112222...',
      '....23323333332321122222112111111121111111111111111111111122....',
      '....22233323223321233322122211111111111111111111111111111112....',
      '.....222112333232111122111111112111111112211111111111111111.....',
      '.....232133333322111121111112222111111122111111111111111111.....',
      '......1112122332221112211111112111111111111111111111111111......',
      '......1222122322221111111111111111111111111111111111111111......',
      '.......11122222221111111111111122211111111111111111111111.......',
      '........111222222111111111112221211111111111111111111111........',
      '.........1111212111111111111111111111111111111111111111.........',
      '..........11111111111111111111111111111111111111111111..........',
      '...........111111111111111111111111111111111111111111...........',
      '............1111111111111111111111111111111111111111............',
      '.............11111111111111111111111111111111111111.............',
      '..............111111111111111111111111111111111111..............',
      '...............1111111111111111111111111111111111...............',
      '.................111111111111111111111111111111.................',
      '...................11111111111111111111111111...................',
      '.....................1111111111111111111111.....................',
      '.........................11111111111111.........................',
      '................................................................',
      '................................................................',
    ] },
  };

  // ---------------------------------------------------------------- a world's flight log (SSR-3)
  // On a Solar System world's profile and a round moon's page: every craft GCAT records reaching it, in order, with the
  // date it got there, how its trip there ended in GCAT's own words, and the landers it carried down; a short timeline
  // above. Built only from the EXPLORERS records (data/explorers.js, 47l-explorers.js), each a GCAT record joined on its
  // GCAT id: the world is GCAT's own destination for the craft, never a match on a craft's name. A craft that is still a
  // hidden easter egg stays "???" as it does on the EXPLORERS page. ON THE MAP opens a craft the SPACECRAFT map draws
  // and earns FLIGHT LOG.

  // A world's name in GCAT's places (export_explorers.py's place()); Earth has none: GCAT's Earth visits are flybys on
  // the way somewhere else.
  const flightPlace = name => (name === 'Earth' ? null : name === 'Moon' ? 'the Moon' : name);
  // The EXPLORERS page's world filter for a world (a moon is listed under its planet; the far dwarfs under Beyond).
  const FLIGHT_GROUPS = { Moon: 'Moon', Pluto: 'Beyond', Haumea: 'Beyond', Makemake: 'Beyond', Eris: 'Beyond', Ceres: 'Small worlds' };
  const flightGroup = (name, parent) => FLIGHT_GROUPS[name] || FLIGHT_GROUPS[parent] || parent || name;

  // Each craft that reached the world: [explorer, date it got there, how it ended there ([date, note]), what it carried down].
  function flightLogEntries(data, place) {
    const out = [];
    for (const e of data.explorers) {
      const reached = (e.to || []).find(([to]) => to === place);
      const end = e.l && e.l[0] === place ? [e.l[2], e.l[3]] : null;
      const down = (e.c || []).filter(([, world]) => world === place);
      if (!reached && !end && !down.length) continue;
      out.push({ e, date: reached ? reached[1] : null, end, down });
    }
    const when = x => x.date || (x.end && x.end[0]) || x.e.y || '';
    return out.sort((a, b) => when(a).localeCompare(when(b)));
  }

  function flightLogRow(x, names) {
    const { e } = x, egg = explorerEgg(e);
    const blank = text => esc(explorerBlank(text, egg));
    const name = egg ? '???' : esc(e.n);
    const parts = [];
    if (x.date) parts.push(`got there ${esc(x.date)}`);
    if (x.end) parts.push(`${x.end[1] ? `ended: "${blank(x.end[1])}"` : 'ended its trip there'}${x.end[0] ? ` ${esc(x.end[0])}` : ''}`);
    if (x.down.length) {
      parts.push(`carried down: ${x.down.map(([n, , note]) => `${explorerSecret(n) ? '???' : blank(n)}${note ? ` ("${blank(note)}")` : ''}`).join(', ')}`);
    }
    const open = e.h && !egg ? ` <button type="button" class="linkish" data-flight="${esc(e.k ? 'Spacecraft' : e.h)}" aria-label="${esc(e.n)} on the map">ON THE MAP</button>` : '';
    return `<li><b>${name}</b> · ${blank(names[e.s] || e.s || 'unknown')} · launched ${esc((e.y || '?').slice(0, 4))}${open}
      ${parts.length ? `<br>${parts.join(' · ')}` : ''}</li>`;
  }

  // Fills `slot` with the flight log of `name` (a planet, dwarf planet or moon; `parent` is a moon's planet). `live` says
  // whether the page is still the one the player has open.
  function fillFlightLog(slot, name, parent, live) {
    const place = flightPlace(name);
    if (!slot || !place) return;
    loadExplorers().then(data => {
      if (!live()) return;
      const next = onTheWay(name);   // SSR-7 (30i-links.js)
      const names = Object.fromEntries(data.programmes.map(([s, n]) => [s, n]));
      const list = flightLogEntries(data, place);
      const group = flightGroup(name, parent);
      const more = `<button type="button" class="linkish" data-flight-world="${esc(group)}">EVERY CRAFT TO ${esc(group.toUpperCase())} IN EXPLORERS</button>`;
      if (!list.length) {
        slot.innerHTML = `<h3 class="facts-title">FLIGHT LOG</h3>
          <p>${parent ? `GCAT records craft by the world they were sent to: the ones that came to ${esc(name)} are in
            ${esc(parent)}'s flight log.` : 'No craft in GCAT\'s records has reached it yet.'} ${more}</p>${next}`;
      } else {
        const first = list[0], last = list[list.length - 1];   // in order; GCAT has no arrival date for some (most Luna craft)
        const when = x => (x.date ? `, ${esc(x.date)}` : x.e.y ? `, launched ${esc(x.e.y)}` : '');
        const named = x => (explorerEgg(x.e) ? '???' : esc(x.e.n));
        const rows = list.map(x => flightLogRow(x, names)).join('');
        slot.innerHTML = `<h3 class="facts-title">FLIGHT LOG (${esc(fmt(list.length))} CRAFT)</h3>
          <ul class="facts flight-timeline">
            <li><b>First to get there</b>: ${named(first)}${when(first)}</li>
            ${list.length > 1 ? `<li><b>Latest to arrive</b>: ${named(last)}${when(last)}</li>` : ''}
          </ul>
          ${list.length > 8 ? `<details><summary>Every craft, in the order they got there</summary><ul class="facts flight-list">${rows}</ul></details>`
            : `<ul class="facts flight-list">${rows}</ul>`}
          <p class="note">From GCAT (J. McDowell), read ${esc(data.generated)}: an independent catalogue, not yet checked by a
            person. The date is when a craft got there; the words in quotes are GCAT's own on how its trip there ended.
            ${more}</p>${next}`;
      }
      slot.querySelectorAll('[data-flight]').forEach(b => b.addEventListener('click', () => {
        achieve('flight-log');
        closeWorldProfile();
        lookup(b.dataset.flight);
      }));
      slot.querySelector('[data-flight-world]')?.addEventListener('click', ev => {
        closeWorldProfile();
        showExplorers(true, ev.currentTarget.dataset.flightWorld);
      });
    }, () => { if (live()) slot.innerHTML = ''; });
  }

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

  // ---------------------------------------------------------------- knowledge links (SSR-7, SOLAR_SYSTEM_RENAISSANCE.md)
  // What links a world to the rest: the craft still on their way to it (ON THE WAY, under its flight log) and, on a
  // round moon's page, its planet's other round moons. Only from data/solar.js: the missions' own pages, quoted word for
  // word or with their date labels checked (NEXT_MISSIONS, build_solar_system.py), and JPL's round moons (SSR-1). A
  // craft that is an easter egg stays ??? until found, as on EXPLORERS.

  // ON THE WAY for a world: '' when nothing is travelling to it.
  function onTheWay(name) {
    const solar = window.STARMAP_SOLAR;
    const list = ((solar && solar.next) || []).filter(m => m.worlds.includes(name));
    if (!list.length) return '';
    const rows = list.map(m => {
      if (m.egg && !progress.eggs[m.egg]) {
        return `<li><b>???</b>: a craft still to be found, arriving in ${esc(m.arrives)}.</li>`;
      }
      const said = m.lines.length ? m.lines.map(l => `"${esc(l)}"`).join(' ') : esc(m.plain);
      return `<li><b>${esc(m.craft)}</b>, arriving in ${esc(m.arrives)}: ${said} <span class="note">(${solarLink(m.source)})</span></li>`;
    }).join('');
    return `<h3 class="facts-title">ON THE WAY</h3><ul class="facts on-the-way">${rows}</ul>
      <p class="note">Craft still travelling here, from each mission's own page; plans can change.</p>`;
  }

  // A round moon's siblings: buttons that open their pages in the same window.
  function moonSiblings(name, parent) {
    const solar = window.STARMAP_SOLAR;
    const others = ((solar && solar.round[parent]) || []).filter(n => n !== name && moonHasPage(n));
    if (!others.length) return '';
    return `<h3 class="facts-title">${esc(parent.toUpperCase())}'S OTHER ROUND MOONS</h3>
      <p class="moon-siblings">${others.map(n => `<button type="button" class="linkish" data-sibling="${esc(n)}">${esc(n.toUpperCase())}</button>`).join(' ')}</p>`;
  }

  // ---------------------------------------------------------------- the planets' pixel art (generated)
  // Made by scripts/starmap/draft_planet_art.py from NASA's photos (pixel-art/references/solar-system/), for the
  // planets the owner picked (SSR-6). Same format as MOON_ART (30f-moon-art.js): each cell a tone from darkest (0)
  // to brightest, . outside the disc. Do not edit: run the script.
  const PLANET_ART = {
    venus: { tones: ['#d1cbc6', '#dddbda', '#e8eaec'], edge: 0, grid: [
      '................................................................',
      '................................................................',
      '.........................11111110000000.........................',
      '.....................2222111111000000000000.....................',
      '...................22222221111100000000000000...................',
      '.................222222221111100000000000000000.................',
      '...............2222222221111000000000000000000000...............',
      '..............222222222111000011000000000000000000..............',
      '.............22222222111111111111000000000000000000.............',
      '............2222222211111111111111100000000000000000............',
      '...........222222221111111111111111000000000000000000...........',
      '..........22222222111111111111111110000000000000000000..........',
      '.........2222222211111111111111111100000000000000000000.........',
      '........222222221111111111111111110000000000000000000000........',
      '.......22222222111111111111111111101000000000000000000000.......',
      '......1222222111111111111111111111111000000000000000000000......',
      '......1222221111111111111111111111110000000000000000000000......',
      '.....112111211111111112211111111111000000000000000000000000.....',
      '.....121112211122111222221111111111000000000000000000000000.....',
      '....12112221122222222222111111111110000000000000000000000000....',
      '....11122222222222222211111111111100000000000000000000000000....',
      '...1112222222222222221111111100010000000000000000000000000000...',
      '...1111122222222211122111111000000000000000000000000000000000...',
      '...1111222222222221121111111000000000010000000000000000000000...',
      '...1111222222222111111111110000000000010000000000000000000000...',
      '..011122222221111111111111000000000001100000000000000000000000..',
      '..011111112222222111111111000000000011100000000000000000000000..',
      '..111111122222211111111100000000000111100000000000000000000000..',
      '..011111122221110001111100000000011111100000000000000000000000..',
      '..001111112211100011100000000111111111101110000000000000000000..',
      '..011111111111110111100000000111111111111111110000000000000000..',
      '..010011111111110110000000001111111111111111100000000000000000..',
      '..000000000111111000000000011111111111111111000000000000000000..',
      '..000000000110100000000000111111211112222111000000000000000000..',
      '..000000000000000000000011111111111122221110000000000000000000..',
      '..000000000000000000001111111111221222211111000000000000000000..',
      '..000000000000000000001111111111222222211110000000000000000000..',
      '..000000000000000000000111111122222222211100000000000000000000..',
      '..000000000000000010001111112222222222211100000000000000000000..',
      '...0000000000000001101111111222222222211100000000000000000000...',
      '...0000000000000111111111122222222222111100000000000000000000...',
      '...0000000000001111111111222222222221111000000000000000000000...',
      '...0000000000001111111111222222222211111100000000000000000000...',
      '....00000000000111111111222222222222111110111111110000000000....',
      '....00000000000001111112222222222221111111111111110000000000....',
      '.....000000000000111111222222222221111111111111111000000000.....',
      '.....000000000011111122222222222111111111221111011000000000.....',
      '......0000000011111112211222222111111112221111000000000000......',
      '......0000000111111112111221221111111222211110000000000000......',
      '.......00000011111111111221211112212222221110000000000000.......',
      '........000001111111111122111122222222221111100000000000........',
      '.........0000111111111111111122222222221111111000000000.........',
      '..........00011111111111111112212222222111111100000000..........',
      '...........000111111111111111112222222111111110000000...........',
      '............0011111111111112112222222111111111000000............',
      '.............01011111111111111222222211111111100000.............',
      '..............001111111111111222222211111111110000..............',
      '...............0011111111111222222221111111111000...............',
      '.................000011111112222222111111111110.................',
      '...................00001111122222211111111111...................',
      '.....................0001111222222111111111.....................',
      '.........................11112221111111.........................',
      '................................................................',
      '................................................................',
    ] },
    mars: { tones: ['#4b3f3b', '#715849', '#8c6b4c', '#937f6d', '#b48356'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................11112222222212.........................',
      '.....................1111122222222221112211.....................',
      '...................11121222222222222112221000...................',
      '.................111122222222222221111111111110.................',
      '...............1111122222222222221111111111111200...............',
      '..............111111222222222222111111000000011210..............',
      '.............11111222222222222221111100000000011200.............',
      '............1111222222222222222211111100000000012211............',
      '...........111223222112222222221111111000000000122222...........',
      '..........11133332222222222222222111111111111011222222..........',
      '.........1113333322333222222322222122211111111111212424.........',
      '........111133333333333333333322222222222111111111122244........',
      '.......11113333333333333333333222222222222222211111244244.......',
      '......1100222333333333333222322222222222222222211112444444......',
      '......1001222333333333322222222222222222222222221112444444......',
      '.....110122233333333332222222222222222222111222211122444444.....',
      '.....312233333333333332222222222222222222121122211122424444.....',
      '....31132333333333333322222222222222223222222222221224222444....',
      '....31233333333333333333222222223323323222222222222222222244....',
      '...1323333333333333333322222233333222233333322222222222442444...',
      '...1133333333333333223222122222222222333334422222222222244444...',
      '...1133333332232322232222211122222222223344442222222222424444...',
      '...1133333322222322222222211232200002222244442222222212144444...',
      '..013333333333222222222222333332101244242244442222442142144444..',
      '..033333333433222222222223333332111222222444442222444422224444..',
      '..033333333333222222222222443442211244444444442224224442124444..',
      '..133333333332222221112222222222111122242244444222001441124444..',
      '..133333333222222211222222444221120011222444444420001442113344..',
      '..333333333224221001222222222221122112224222444220012442212244..',
      '..113333333222011111111122222221100111112444244441122422211344..',
      '..113333333222002221100000111000111000001444444444222422222344..',
      '..113333333220012221110001011000000011111444422444212222111134..',
      '..011233333220011211111111124200011011111244444444412222100013..',
      '..001123333111001111111111122220111111001124444444422222111113..',
      '..000113333111000111111111222221122112200012244444422222111111..',
      '..000112333311111111111111222222221001111011112244422222111111..',
      '..000112223311111111111111122222221001111002211111242221111001..',
      '...0001332222111111111111112222222111110000112111000111101001...',
      '...0001111122111111111111111211212222221001122221111100000001...',
      '...0000111122211111111111112111112222222112224422221000001111...',
      '...0000111112211122111111111111122222442224444422211100111111...',
      '....00001111222112111111111112221122244444444444421221011111....',
      '....00001111122222211111111122212222224444444444212441113313....',
      '.....000011112122222111111111211122222224444444221444111333.....',
      '.....000000111122212111111111111112222223444444222444113333.....',
      '......0000001111222111111111111111112223334444344443411333......',
      '......0000000111111111111111011111111223333333344433313331......',
      '.......00000000111111110000000111111122333333333333311311.......',
      '........000000000000000000000001111113333333333333331111........',
      '.........0000000000000000000000011111333333333333333311.........',
      '..........00000000000000000000000000133333333111133331..........',
      '...........000000000000000000000000000111111001111333...........',
      '............0000000000000000000000000001111100011113............',
      '.............00000000000000000000000000011110000111.............',
      '..............000000000000000000000000000111000001..............',
      '...............0000000000000000000000000001100000...............',
      '.................000000000000000000000000000000.................',
      '...................00000000000000000000000000...................',
      '.....................0000000000000000000000.....................',
      '.........................00000000000000.........................',
      '................................................................',
      '................................................................',
    ] },
    jupiter: { tones: ['#745a41', '#796a58', '#817466', '#8a7e71', '#898283', '#928e95'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................45555555555555.........................',
      '.....................3344445555555555555555.....................',
      '...................33333334334444444444444444...................',
      '.................223222333333333333333333333333.................',
      '...............2222233233333333333333333333333333...............',
      '..............112233333333333333333333333333333333..............',
      '.............12223323333333333333333333333333333333.............',
      '............2112222322332233333333333333333333333333............',
      '...........222222332333332222333333333333333333333333...........',
      '..........11111223333333332233322222222222222222222222..........',
      '.........2111122222221122333333333333333333333333333333.........',
      '........222212222222232232222333333333333333333333333333........',
      '.......23333344444443333333333333344444444444444444444444.......',
      '......4444445555555555555555555555555555555555555555555555......',
      '......4444444444555555555555555555555555555555555555555555......',
      '.....122212222244411113333333331222222222222222222222222222.....',
      '.....111111111211111111111111111111111111111111111111111111.....',
      '....44444445444133333334444444444442222222222222222222222222....',
      '....44445555545445555555555555444444444444444444444444444444....',
      '...2222111333322333332233333332222111111111111111111111111111...',
      '...2211111112332322122222222221111111111111111111111111111111...',
      '...0111100112232110111111011100100000000000000000000000000000...',
      '...0010100000111110001100011000100000000000000000000000000000...',
      '..000001111000111111000000001001000000000000000000000000000000..',
      '..000000000210000001000000011000000000000000000000000000000000..',
      '..000000000121110000000000000000000000000000000000000000000000..',
      '..111111112211133022222222333222111111111111111111111111111111..',
      '..443333334433333343333344443333222222222222222222222222222222..',
      '..444444444444455554444444444444432222222222222222222222222222..',
      '..444444445445445555554455554444432222222222222222222222222222..',
      '..444555544444554554454555555444422222222222222222222222222222..',
      '..454555554555555555555555555444444222222222222222222222222222..',
      '..555555555555555555555555555555544444444444444444444444444444..',
      '..444444455555555544555544544444444444444444444444444444444444..',
      '..221222233112212223333322422222122111111111111111111111111111..',
      '..111221211111111112111122221111111111111111111111111111111111..',
      '..122112112222333332222122221111000000000000000000000000000000..',
      '...4332334344433332111111111110000000000000000000000000000000...',
      '...3422224232222221233311000000000000000000000000000000000000...',
      '...2322331222221113332333300000000000000000000000000000000000...',
      '...2221211121111233222223332000000000000000000000000000000000...',
      '....21111110011223221111122222211111111111111111111111111111....',
      '....55555554433332221000122222212211111111111111111111111111....',
      '.....555555555555522211112223333322222222222222222222222222.....',
      '.....444444444444444332233333332222222222222222222222222222.....',
      '......2233443444444442333333322222111111111111111111111111......',
      '......2334343434444444444444232222222222222222222222222222......',
      '.......33222232333344444444333444444444444444444444444444.......',
      '........222222222222222222222111111111111111111111111111........',
      '.........2222111222211111222212111111111111111111111111.........',
      '..........21251112222211122211211111111111111111111111..........',
      '...........111111112211111111111111111111111111111111...........',
      '............2222222222222222221111111111111111111111............',
      '.............44444444333333332222222222222222222222.............',
      '..............444444443333333322222222222222222222..............',
      '...............2223333233332221111111111111111111...............',
      '.................232222233222222222222222222222.................',
      '...................33333333323333333333333333...................',
      '.....................3333335555555555555555.....................',
      '.........................55555555555555.........................',
      '................................................................',
      '................................................................',
    ] },
    neptune: { tones: ['#323e9d', '#3646b0', '#3553c2', '#4359dc', '#5971ff'], edge: 2, grid: [
      '................................................................',
      '................................................................',
      '.........................33333333333333.........................',
      '.....................3333333333333333323333.....................',
      '...................33333333333333333333222222...................',
      '.................333333333333223222333333222222.................',
      '...............3333221111111111111111111111122122...............',
      '..............221111110100001111111100101111111111..............',
      '.............21110000000011111111110000000000000111.............',
      '............1110010111111111111111111110000000000001............',
      '...........000011111111111111111111111111100000000001...........',
      '..........00011111111222222222222222211111110000000001..........',
      '.........0000111111222222222222222222222111110000000001.........',
      '........000001111122222222222222222222222111111000000001........',
      '.......00000111222222222222222333333332222111111000000011.......',
      '......1000111222222222222222222333333333222211111000000001......',
      '......1001111222222222222222222222333333332222111110000001......',
      '.....111111222222222222222222222222333333332222211100000011.....',
      '.....111112222222222222222222222222233333322222211111000011.....',
      '....11111122222222222222222222222222333333222222211110000011....',
      '....11111222222222222222222222222222233333322222111111000011....',
      '...1111112222222222222222222222222222333333322221111110000111...',
      '...1111112222222222222222222222222222333333322222111110000112...',
      '...1111122222222222222222222222222222333333333222111110000112...',
      '...1111122222222222222222221112222222233333333222111110000111...',
      '..111112222222222222222111112111111112223333333222211110001122..',
      '..111122222222222222221111112200000000011223333222221110001121..',
      '..111122222222222222222111112220000000000012233222221111000111..',
      '..111122222222222222222222211224211000000011223332221111100111..',
      '..112222222222222222222222223344222111111112222333222111110111..',
      '..112222222222222222222222222344443333222222332223332211111111..',
      '..111222222222222222222222222222223333333333233222222211111111..',
      '..111222222222222222222222222222222223333333333211221221111111..',
      '..111222222222222222222222222222222223333323333332211111211121..',
      '..111122222222222222222222222222222222332222222222111111212222..',
      '..111222222222222222222222222222222222222222222111111111122232..',
      '..111222222222222222222222222222222222222222222111111111122333..',
      '..111222222222222222222222222222223333222222222111111111112333..',
      '..111222222222222222222222222222222222222222221111111101111333..',
      '...1122222222222222222222222222222222222222222211111110111133...',
      '...1222222222222222222222222222222222222222222211111111111223...',
      '...2222222222222222222111111111111111112222221111111111111222...',
      '...2222222222222211111111111111111111111111112111111111122322...',
      '....22223321221111110000000000000000010111111111111111112322....',
      '....22233321111110000000000000000000000000111111111111223322....',
      '.....222212111100000000000000000000000000000111111111122322.....',
      '.....222121100000011110000000000000000000000001101111223322.....',
      '......2221101111100111000000000000000000000000001011123322......',
      '......2221111111100000000000000000000000000000000011223322......',
      '.......22111111110000000000000000000000000000000001123322.......',
      '........221111110000000000000000000000000000000000123322........',
      '.........2211211000011111111111111101000000000000112322.........',
      '..........33121111111111112222221111111100000000112322..........',
      '...........122111111212223333333222211111111011112322...........',
      '............2222122222333333333333333221111111112332............',
      '.............22222223333333333333333333321122222333.............',
      '..............322233333333333333333333333222333333..............',
      '...............3223333333333333333333333333333333...............',
      '.................333333333333333333333333333333.................',
      '...................33333333333333333333333333...................',
      '.....................3333333333333333333333.....................',
      '.........................33333333333333.........................',
      '................................................................',
      '................................................................',
    ] },
  };

  // ---------------------------------------------------------------- easter egg: home
  // Our own Solar System, drawn by the same engine with hand-made pixel art (we know what these
  // planets look like). Not on the map (the map is the view from here) and not in the type-ahead:
  // search "Sun", "Solar System", "Earth" or "home" to find it.
  // Values: NASA Planetary Fact Sheet. Temperatures are equilibrium temperatures worked out the
  // way the Kepler catalog does (Bond albedo 0.3: 255 K / sqrt(AU)), so colours compare fairly.
  const HOME_QUERY = /^(the )?(sun|sol|solar system|earth|home|you are here)$/i;
  // NAV-004: a planet's name opens the Solar System with its profile, as a moon's name does (47m-moon-eggs.js). Earth
  // is home itself and Pluto an easter egg (47b-dwarfs.js): both keep their own routes, which come first.
  const PLANET_QUERY = /^(the planet )?(mercury|venus|mars|jupiter|saturn|uranus|neptune)$/i;
  const NASA_SCIENCE = 'https://science.nasa.gov/';
  const SOLAR = {
    home: true, teff: 5772, srad: 1, smass: 1, age: 4.6, met: 0, spectype: 'G2 V',
    planets: [
      // name, radius (Earths), mass (Earths), period (d), a (AU), e, found, sprite radius (px)
      ['Mercury', 0.383, 0.0553, 87.97, 0.387, 0.206, 'antiquity', 2],
      ['Venus', 0.949, 0.815, 224.7, 0.723, 0.007, 'antiquity', 2],
      ['Earth', 1, 1, 365.25, 1, 0.017, 'here', 3],
      ['Mars', 0.532, 0.107, 687.0, 1.524, 0.094, 'antiquity', 2],
      ['Jupiter', 11.21, 317.8, 4331, 5.203, 0.049, 'antiquity', 6],
      ['Saturn', 9.45, 95.2, 10747, 9.537, 0.052, 'antiquity', 5],
      ['Uranus', 4.01, 14.5, 30589, 19.19, 0.047, 1781, 4],
      ['Neptune', 3.88, 17.1, 59800, 30.07, 0.010, 1846, 4],
      ['Pluto', 0.186, 0.0022, 90560, 39.48, 0.249, 1930, 2],   // a dwarf planet since 2006
    ].map(solarBody),
    // drawn as drifting dots; edges are approximate
    belts: [
      { name: 'asteroid belt', a0: 2.2, a1: 3.2, n: 170, color: '#8c8475' },
      { name: 'Kuiper Belt', a0: 30, a1: 50, n: 240, color: '#56708f' },
    ],
  };
  // The other four dwarf planets join the drawing and the table once each is found (47b-dwarfs.js): NASA/JPL elements.
  const SOLAR_DWARFS = [
    ['Ceres', 0.0738, 0.000157, 1682, 2.77, 0.079, 1801, 1],
    ['Haumea', 0.12, 0.00066, 103774, 43.1, 0.195, 2004, 1],
    ['Makemake', 0.112, 0.00052, 111845, 45.6, 0.16, 2005, 1],
    ['Eris', 0.183, 0.0028, 203830, 67.9, 0.44, 2005, 2],
  ].map(solarBody);
  const solarNow = () => ({ ...SOLAR, planets: [...SOLAR.planets, ...SOLAR_DWARFS.filter(p => progress.eggs[p.art])].sort((a, b) => a.sma - b.sma) });
  function solarBody([name, radius, mass, period, sma, ecc, year, sprite]) {
    const dwarf = ['Pluto', 'Ceres', 'Haumea', 'Makemake', 'Eris'].includes(name);
    return {
      name, koi: 'Sol ' + name, status: 'confirmed', radius, mass, mass_kind: 'measured', period, sma, ecc,
      teq: Math.round(255 / Math.sqrt(sma)), insol: 1 / sma ** 2, year, sprite,
      art: name.toLowerCase(),
      url: `${NASA_SCIENCE}${dwarf ? 'dwarf-planets/' : ''}${name.toLowerCase()}/`,
      note: name === 'Earth' ? 'home ★' : dwarf ? 'dwarf planet' : 'planet',
    };
  }

  // Pixel colour of each Solar System planet at (dx, dy) on a disc of radius r; `spin` (pixels)
  // scrolls surface features sideways so the planet turns.
  // A moon's grid (30f-moon-art.js) sampled at any size: the cell under (dx, dy) on a disc of radius r.
  function moonPhotoArt(name, dx, dy, r, table = MOON_ART) {
    const art = table[name], n = art.grid.length;
    const at = d => Math.min(n - 1, Math.max(0, Math.floor((d / r + 1) / 2 * n)));
    const v = art.grid[at(dy)][at(dx)];
    return art.tones[v === '.' ? art.edge : Number(v)];   // the very edge, outside the photo's disc
  }
  const SOLAR_ART = {
    ceres: (dx, dy, r, spin) => DWARFS.ceres.art(dx, dy, r, spin), haumea: (dx, dy, r, spin) => DWARFS.haumea.art(dx, dy, r, spin),
    makemake: (dx, dy, r, spin) => DWARFS.makemake.art(dx, dy, r, spin), eris: (dx, dy, r, spin) => DWARFS.eris.art(dx, dy, r, spin),
    mercury: (dx, dy, r, spin) => (hash(`me${Math.floor(dx + spin)},${dy}`) < 0.25 ? '#6f6a66' : '#9c9792'),
    // Venus, Mars, Jupiter and Neptune from NASA's photo of each (30j-planet-art.js, draft_planet_art.py; SSR-6, the
    // owner's pick). A photo shows one face, so like the moons they do not turn.
    venus: (dx, dy, r) => moonPhotoArt('venus', dx, dy, r, PLANET_ART),
    mars: (dx, dy, r) => moonPhotoArt('mars', dx, dy, r, PLANET_ART),
    jupiter: (dx, dy, r) => moonPhotoArt('jupiter', dx, dy, r, PLANET_ART),
    neptune: (dx, dy, r) => moonPhotoArt('neptune', dx, dy, r, PLANET_ART),
    // The round moons, each from NASA's photo of it (30f-moon-art.js, make_moon_art.py). They always show their planet
    // the same face, so they do not turn.
    moon: (dx, dy, r) => moonPhotoArt('moon', dx, dy, r), io: (dx, dy, r) => moonPhotoArt('io', dx, dy, r),
    europa: (dx, dy, r) => moonPhotoArt('europa', dx, dy, r), ganymede: (dx, dy, r) => moonPhotoArt('ganymede', dx, dy, r),
    callisto: (dx, dy, r) => moonPhotoArt('callisto', dx, dy, r),
    mimas: (dx, dy, r) => moonPhotoArt('mimas', dx, dy, r), enceladus: (dx, dy, r) => moonPhotoArt('enceladus', dx, dy, r),
    tethys: (dx, dy, r) => moonPhotoArt('tethys', dx, dy, r), dione: (dx, dy, r) => moonPhotoArt('dione', dx, dy, r),
    rhea: (dx, dy, r) => moonPhotoArt('rhea', dx, dy, r), titan: (dx, dy, r) => moonPhotoArt('titan', dx, dy, r),
    iapetus: (dx, dy, r) => moonPhotoArt('iapetus', dx, dy, r),
    miranda: (dx, dy, r) => moonPhotoArt('miranda', dx, dy, r), ariel: (dx, dy, r) => moonPhotoArt('ariel', dx, dy, r),
    umbriel: (dx, dy, r) => moonPhotoArt('umbriel', dx, dy, r), titania: (dx, dy, r) => moonPhotoArt('titania', dx, dy, r),
    oberon: (dx, dy, r) => moonPhotoArt('oberon', dx, dy, r),
    triton: (dx, dy, r) => moonPhotoArt('triton', dx, dy, r), charon: (dx, dy, r) => moonPhotoArt('charon', dx, dy, r),
    earth: (dx, dy, r, spin) => earthSurface(dx, dy, r, spin),
    saturn: (dx, dy, r) => ['#eadcab', '#d3b77c', '#e6d09a', '#c9ab72'][Math.floor((dy + r) / (2 * r + 1) * 4)],
    uranus: (dx, dy, r) => (dy % 3 === 0 ? '#98d6dc' : '#ace6eb'),
    pluto: (dx, dy, r, spin) => {   // the bright "heart" (Tombaugh Regio) next to dark Cthulhu
      const P = 4 * r + 2, u = (((dx + spin + P / 2) % P) + P) % P - P / 2;   // longitude, turning with the planet
      const h = r * 0.42, x = Math.abs(u) / h, y = dy / h - 0.15;      // heart: two lobes and a point
      if ((x - 0.45) ** 2 + (y + 0.25) ** 2 < 0.36 || (y >= -0.25 && x + y * 0.75 < 0.8)) return '#f2ece2';
      if (((u + h * 2.4) / (h * 1.2)) ** 2 + ((dy - r * 0.15) / (r * 0.3)) ** 2 < 1) return '#6e4f3c';   // Cthulhu
      return hash(`pl${Math.floor((dx + spin) / 2)},${dy}`) < 0.2 ? '#bb9d78' : '#d1b48e';
    },
  };

  // Earth: NASA's Blue Marble as a 128 x 64 pixel map (data/earth.js, scripts/starmap/make_earth_map.py)
  // wrapped onto a globe tipped by its 23.4° axial tilt, turning west to east, with a few drifting
  // clouds. `spin` is in pixels, so the surface moves at the same speed as on the other planets.
  const EARTH_MAP = window.STARMAP_EARTH || null;
  const EARTH_TILT = 23.4 * Math.PI / 180, EARTH_LON0 = 0.3;   // start over Africa and Europe
  function earthSurface(dx, dy, r, spin) {
    if (!EARTH_MAP) return '#2a5fbf';
    const R = r + 0.5, c = Math.cos(EARTH_TILT), s = Math.sin(EARTH_TILT);
    const x = (dx * c + dy * s) / R, y = (dy * c - dx * s) / R;   // undo the tilt
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const lat = Math.asin(clamp(-y, -1, 1)), turn = Math.atan2(x, z);
    const lon = turn + EARTH_LON0 - spin / R;
    const { width: W, height: H, rows, colors } = EARTH_MAP;
    const row = clamp(Math.floor((0.5 - lat / Math.PI) * H), 0, H - 1);
    const cloudLon = lon + spin / R * 0.35;   // weather drifts a little against the ground
    const cell = Math.floor(((cloudLon / (2 * Math.PI)) % 1 + 1) % 1 * 48);
    if (hash(`cl${cell >> 1},${row >> 2}`) < 0.14 && hash(`cm${cell},${row >> 1}`) < 0.55) return '#f4f8ff';
    const col = Math.floor((((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1 * W);
    return colors[rows[row][col]] || '#2a5fbf';
  }

  // Rings as dotted ellipses around the planet: the far half before the planet, the near half after.
  function planetRing(ctx, x, y, rx, ry, color, near) {
    ctx.fillStyle = color;
    const n = Math.round(rx * 7);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI;
      if ((Math.sin(a) > 0) !== near) continue;
      ctx.fillRect(Math.round(x + rx * Math.cos(a)), Math.round(y + ry * Math.sin(a)), 1, 1);
    }
  }

  function solarPlanet(ctx, x, y, p, lx, ly, t) {
    const r = p.size, x0 = Math.round(x), y0 = Math.round(y), art = SOLAR_ART[p.art];
    const spin = REDUCED_MOTION ? 0 : t * (p.art === 'jupiter' || p.art === 'saturn' ? 3 : 1.5);
    const ring = p.art === 'saturn' ? [r * 2.2, r * 0.75, '#d9c79a'] : p.art === 'uranus' ? [r * 0.5, r * 1.7, '#7fb5ba'] : null;
    if (ring) planetRing(ctx, x0, y0, ring[0], ring[1], ring[2], false);
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
      for (let dx = -w; dx <= w; dx++) {
        const lit = (dx * lx + dy * ly) / (r + 0.5);
        const f = r < 8 ? (lit > 0.3 ? 1.15 : lit < -0.35 ? 0.45 : 0.9)   // small: three clear steps
          : lit > 0.45 ? 1.12 : lit > 0.1 ? 1 : lit > -0.2 ? 0.85 : lit > -0.45 ? 0.62 : 0.42;   // big: a softer terminator
        ctx.fillStyle = shade(art(dx, dy, r, spin).toLowerCase(), f);
        ctx.fillRect(x0 + dx, y0 + dy, 1, 1);
      }
    }
    if (ring) planetRing(ctx, x0, y0, ring[0], ring[1], ring[2], true);
    if (!p.noMoon) solarMoons(ctx, x0, y0, r, p.art, t);
  }

  // The best-known moons, nearest first: [name, orbital period (days), colour]. A negative period
  // orbits backwards (Triton). Drawn as 1-pixel dots, evenly spaced outside the planet (and its
  // rings), turning at a compressed speed like the planets; Uranus's moons circle its sideways
  // equator. Distances are not to scale.
  const MOONS = {
    earth: [['Moon', 27.32, '#c9c6c0']],
    mars: [['Phobos', 0.319, '#8a7d70'], ['Deimos', 1.263, '#a39484']],
    jupiter: [['Io', 1.769, '#e8d36a'], ['Europa', 3.551, '#efe6d2'], ['Ganymede', 7.155, '#a89e90'],
              ['Callisto', 16.69, '#6f665c']],
    saturn: [['Enceladus', 1.370, '#ffffff'], ['Rhea', 4.518, '#cfcac2'], ['Titan', 15.95, '#e0a84a'],
             ['Iapetus', 79.33, '#9a8f80']],
    uranus: [['Miranda', 1.413, '#b8b4ae'], ['Ariel', 2.520, '#c8c4bd'], ['Umbriel', 4.144, '#86827c'],
             ['Titania', 8.706, '#bdb3a8'], ['Oberon', 13.46, '#a89c90']],
    neptune: [['Triton', -5.877, '#e4c8c0']],
    pluto: [['Charon', 6.387, '#9c958e']],
  };
  function solarMoons(ctx, x0, y0, r, art, t) {
    const moons = MOONS[art];
    if (!moons) return;
    const start = art === 'saturn' ? Math.ceil(r * 2.2) + 1 : r + 2;   // Saturn's start outside the rings
    const time = REDUCED_MOTION ? 1 : t;
    moons.forEach(([name, period, color], k) => {
      const d = start + 2 * k + (art === 'earth' ? 1 : 0);
      const a = Math.sign(period) * time * (2 * Math.PI) / (1.5 * Math.sqrt(Math.abs(period))) * 4 + hash(name) * 6.3;
      const [x, y] = art === 'uranus'
        ? [x0 + d * 0.3 * Math.cos(a), y0 + d * Math.sin(a)]
        : [x0 + d * Math.cos(a), y0 + d * TILT * Math.sin(a)];
      const behind = (art === 'uranus' ? Math.cos(a) : Math.sin(a)) < 0;
      if (behind && Math.hypot(x - x0, y - y0) < r + 0.5) return;   // hidden behind the planet
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    });
  }

  function homeFacts() {
    const link = (path, text) => `<a href="${esc(path)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
    return `
      <h3 class="facts-title">THE SUN</h3>
      <ul class="facts">
        <li><b>Names:</b> officially just <b>the Sun</b> (the IAU asks for a capital S, like Earth and Moon);
          <b>Sol</b> in Latin, which gives us "solar"; <b>Helios</b>, the Sun god of ancient Greece;
          astronomers' symbol <b>☉</b>.</li>
        <li>A G2 V yellow dwarf, about 4.6 billion years old.</li>
        <li>Holds 99.8% of the Solar System's mass: more than 330,000 Earths.</li>
        <li>About 1.4 million km across; about 5,500 °C at the surface and 15 million °C in the core.</li>
        <li>About 150 million km from Earth: its light takes 8 minutes 20 seconds to reach us.</li>
        <li>Carries us once around the Milky Way every ~230 million years.</li>
      </ul>
      <h3 class="facts-title">MOONS</h3>
      <p>The coloured dots around the planets are their best-known moons (distances not to scale):</p>
      <ul class="facts">
        <li><b>Earth</b>: the Moon. <b>Mars</b>: Phobos and Deimos, small and potato-shaped.</li>
        <li><b>Jupiter</b> (95+ moons): the four Galilean moons found by Galileo in 1610: volcanic <b>Io</b>,
          <b>Europa</b> with an ocean under its ice, <b>Ganymede</b>, the largest moon in the Solar System, and
          <b>Callisto</b>.</li>
        <li><b>Saturn</b> (the most, 274): <b>Titan</b>, with a thick orange atmosphere and lakes of methane;
          <b>Enceladus</b>, spraying water from its south pole; <b>Rhea</b>; and two-toned <b>Iapetus</b>.</li>
        <li><b>Uranus</b> (29): <b>Miranda, Ariel, Umbriel, Titania and Oberon</b>, named after characters from
          Shakespeare and Pope; they circle its sideways-tipped equator.</li>
        <li><b>Neptune</b> (16): <b>Triton</b> orbits backwards, probably a captured Kuiper Belt object.</li>
        <li><b>Pluto</b> (5): <b>Charon</b>, plus tiny Nix, Hydra, Kerberos and Styx.</li>
        <li>Moon counts as listed by NASA in 2025; new small moons keep being found.
          Mercury and Venus have none.</li>
      </ul>
      <h3 class="facts-title">BEYOND THE PLANETS</h3>
      <ul class="facts">
        <li><b>Asteroid belt</b> (grey dots): between Mars and Jupiter. All asteroids together weigh less than
          our Moon; the largest asteroid, Vesta, is about 530 km across.</li>
        <li><b>Dwarf planets</b>: Ceres (in the asteroid belt, the only one in the inner Solar System), Pluto,
          Haumea, Makemake and Eris.</li>
        <li><b>Pluto</b> (drawn, with its moon Charon): found by Clyde Tombaugh in 1930 and counted as the ninth
          planet until 2006, when the IAU defined "planet" and Pluto became a dwarf planet: it hasn't cleared
          its orbit of other Kuiper Belt objects. Smaller than our Moon, with a nitrogen-ice "heart" that
          New Horizons photographed in July 2015. Charon is half Pluto's size, so the two circle a point
          between them.</li>
        <li><b>Kuiper Belt</b> (blue dots, zoom out or FIT): a doughnut of icy worlds beyond Neptune, home to Pluto
          and most dwarf planets, possibly millions of objects. New Horizons flew past Arrokoth there on
          1 January 2019. <button type="button" class="linkish" id="open-outer">THE OUTER SOLAR SYSTEM</button>:
          the Kuiper Belt, the scattered disk and the detached objects.</li>
        <li><b>Heliosphere</b>: the bubble blown by the solar wind. Voyager 1 crossed its edge into interstellar
          space in 2012, Voyager 2 in 2018.</li>
        <li><b>Oort Cloud</b>: thought to lie far beyond the Kuiper Belt, the source of long-period comets.
          It has never been imaged directly.</li>
      </ul>
      <p class="note">Official sources: ${[
        link(`${NASA_SCIENCE}solar-system/`, 'NASA: Solar System'),
        link(`${NASA_SCIENCE}sun/facts/`, 'NASA: Sun facts'),
        link('https://nssdc.gsfc.nasa.gov/planetary/factsheet/', 'NASA Planetary Fact Sheet'),
        link(`${NASA_SCIENCE}solar-system/asteroids/`, 'NASA: asteroids'),
        link(`${NASA_SCIENCE}dwarf-planets/`, 'NASA: dwarf planets'),
        link(`${NASA_SCIENCE}solar-system/moons/`, 'NASA: moons'),
        link(`${NASA_SCIENCE}solar-system/kuiper-belt/`, 'NASA: Kuiper Belt'),
        link(`${NASA_SCIENCE}solar-system/oort-cloud/`, 'NASA: Oort Cloud'),
        link(`${NASA_SCIENCE}mission/voyager/`, 'NASA: Voyager'),
        link('https://ssd.jpl.nasa.gov/', 'JPL Solar System Dynamics'),
        link('https://www.iau.org/IAU/IAU/Astronomy-FAQs/FAQs.aspx', 'IAU: how objects are named (FAQ)'),
      ].join(' · ')}</p>`;
  }

  function showHome(updateHash = true) {
    const home = solarNow(), hidden = SOLAR_DWARFS.length - (home.planets.length - SOLAR.planets.length);
    selected = null;
    ++selectToken;   // a system still loading must not replace the Solar System when it arrives
    title.textContent = 'THE SOLAR SYSTEM';
    info.innerHTML = `
      <p class="big">★ YOU ARE HERE ★</p>
      <p>Our own system, about 26,700 light-years from the centre of the Milky Way. It isn't a pixel on
         the map because the map <em>is</em> the view from here: Kepler, trailing Earth around the Sun,
         stared at one patch of Cygnus and Lyra, and every star you can click is hundreds to thousands of
         light-years down that line of sight. Seen from Kepler-90, Earth would dim the Sun by just 0.008%
         for 13 hours once a year, so small that a Kepler looking back at us would most likely miss it.</p>
      ${planetTable(home)}
      <p class="note">${hidden ? `${hidden} more dwarf planet${hidden > 1 ? 's' : ''} will join the drawing once you find ${hidden > 1 ? 'them' : 'it'} (search their names).`
        : 'All five dwarf planets are on the drawing: Ceres in the asteroid belt, the rest out past Neptune.'}</p>
      ${homeFacts()}
      <p class="note">Found: known since antiquity, or the year it was discovered by telescope ·
        temperatures as the Kepler catalog would list them (no greenhouse effect: Venus is really
        ~464 °C) · planet sizes on the drawing are exaggerated; try TRUE SCALE to see how empty it
        really is · you found the easter egg!</p>`;
    worldProfileFor('The Solar System', home);
    info.querySelector('#open-outer')?.addEventListener('click', () => lookup('outer solar system'));   // 47n (SSR-5)
    setScene(buildScene(home));
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#Sun');
  }

  let selectToken = 0;   // a slow chunk load must not overwrite a newer selection
  function select(s, updateHash = true) {
    selected = s;
    systemOpened(s);
    const token = ++selectToken;
    withDetail(s, detail => {
      if (token !== selectToken) return;
      if (s[COL.drawn]) showSystem(s, detail); else showUnconfirmed(s, detail);
    }, () => { if (token === selectToken) showSoon(s); });
    if (token === selectToken && !DETAILS.has(s[COL.name])) {   // still loading
      title.textContent = s[COL.name].toUpperCase();
      info.innerHTML = '<p class="status">Loading…</p>';
    }
    keepInView(s);
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', String(c.dataset.name === s[COL.name])));
    if (updateHash) setHash('#' + encodeURIComponent(s[COL.name]));
  }

  // The search takes names, not pictures: emojis (and their joiners, skin tones and flags) are dropped everywhere.
  const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]/gu;
  const noEmoji = text => String(text).replace(EMOJI, '');
  function lookup(query, updateHash = true) {
    query = noEmoji(query).slice(0, MAX_QUERY);
    if (!query.trim()) return;
    // Easter eggs first; finding one unlocks it in the Galleria (48-gallery.js). Hyphens, underscores and dots
    // count as spaces ("new-horizons", "OSIRIS_REx"); extra or missing spaces don't, on purpose.
    const q = query.trim().replace(/[-_.]/g, ' ');
    if (ASTRO_QUERY.test(q) && progress.ach['lost-in-orbit']) { showAstronaut(updateHash); return; }   // 47c-astronaut.js
    if (MARTIAN_QUERY.test(q)) { showMartian(updateHash); unlockEgg('martian'); return; }   // 47d-martian.js
    if (HUBBLE_QUERY.test(q)) { showHubble(updateHash); unlockEgg('hubble'); return; }   // 47f-hubble.js
    if (HAILMARY_QUERY.test(q)) { unlockEgg('hailmary'); showTauCeti(updateHash); return; }   // 47g-tauceti.js
    if (TAUCETI_QUERY.test(q)) { showTauCeti(updateHash); return; }
    if (ROADSTER_QUERY.test(q)) { showRoadster(updateHash); unlockEgg('roadster'); return; }   // 47k-roadster.js
    const site = launchSiteFor(q);   // the launch sites through the window (47j-launch-sites.js)
    if (site) { showLaunchSite(site, updateHash); unlockEgg(LAUNCH_SITES[site].egg); return; }
    const model = modelFor(q);   // Star Gazer and Colossus, the two models (48d-models.js)
    if (model) { showModel(model, updateHash); return; }
    const rover = roverFor(q);   // Curiosity and Perseverance at work on Mars (47e-rovers.js)
    if (rover) { showRover(rover, updateHash); unlockEgg(rover); return; }
    const dwarf = dwarfFor(q);   // Pluto, Ceres, Haumea, Makemake, Eris (47b-dwarfs.js)
    if (dwarf) { showDwarf(dwarf, updateHash); unlockEgg(dwarf); return; }
    const moon = moonEggFor(q);   // the round moons with a page (47m-moon-eggs.js)
    if (moon) { showMoonEgg(moon, updateHash); unlockEgg(moon); return; }
    const planet = PLANET_QUERY.exec(q);
    if (planet) { showHome(updateHash); openWorldProfile(planet[2][0].toUpperCase() + planet[2].slice(1).toLowerCase()); return; }
    if (HOME_QUERY.test(q)) { showHome(updateHash); unlockEgg(eggForQuery(q)); return; }
    if (ISS_QUERY.test(q)) { showISS(updateHash); unlockEgg('iss'); return; }
    if (KEPLER_QUERY.test(q)) { showKepler(updateHash); unlockEgg('kepler'); return; }
    if (TELESCOPES_QUERY.test(q)) { showTelescopes(updateHash, q); return; }   // 47i-telescopes.js (not an egg)
    if (EXPLORERS_QUERY.test(q)) { showExplorers(updateHash); return; }   // 47l-explorers.js (not an egg)
    if (OUTER_QUERY.test(q)) { showOuter(updateHash, q); return; }   // 47n-outer.js (SSR-5, not an egg)
    if (CRAFT_QUERY.test(q)) {
      showSpacecraft(updateHash, q);
      unlockEgg(eggForQuery(q));
      if (VOYAGERS_QUERY.test(q)) toast('egg', 'TWO VOYAGERS', 'Twin probes, launched in 1977 on different paths. Search VOYAGER 1 or VOYAGER 2 to find each one.');
      return;
    }
    if (/^(the )?tatooine$/i.test(q)) { const k16 = find('Kepler-16'); if (k16) { select(k16, updateHash); tatooineFound(); return; } }
    // "Kepler-22 b": the system, with that planet's profile open (NAV-006); only a planet the system has
    const lettered = /^(.*\d)[\s-]*([b-i])$/i.exec(query.trim());
    const s = find(query) || (lettered && find(lettered[1]));
    if (!s) {
      showUnknown(query, updateHash);
      if (updateHash) setHash('#' + encodeURIComponent(query.trim()));
      nearMiss(q);
      return;
    }
    if (lettered && find(lettered[1]) === s) pendingView = { ...pendingView, planet: `${s[COL.name]} ${lettered[2].toLowerCase()}` };
    select(s, updateHash);
  }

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
    if (updateHash) setHash(focus ? '#' + encodeURIComponent(query) : '#Spacecraft');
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
    if (updateHash) setHash('#ISS');
  }

  // ---------------------------------------------------------------- spacecraft pixel art
  // One sprite per spacecraft in the easter eggs (redrawn larger and shaded in v1.6.0; the first set is in
  // pixel-art/archive/spacecraft/), hand-drawn from official NASA images
  // (pixel-art/references/, sources in pixel-art/references/SOURCES.md) and, for JUICE and
  // BepiColombo, ESA's published designs. Each row is one line of pixels; letters are colours.
  const CRAFT_INK = {
    w: '#eef2f8', s: '#d6dae2', l: '#b8bfcc', m: '#7d8596', d: '#454b5e', k: '#151a2c',   // white -> black
    g: '#d9a441', G: '#9c6b22', y: '#f3d27a',                                           // gold foil
    p: '#2f4fae', P: '#5d7bd6',                                                         // blue solar cells
    n: '#3a4366', N: '#66729c',                                                         // dark solar arrays
    c: '#b8864a', C: '#6e4e2c',                                                         // the ISS's copper arrays
    q: '#d5c3e0', Q: '#8f7aa8',                                                         // Webb's sunshield
    r: '#b0663a',                                                                       // Martian dust
    b: '#1e2f6e',                                                                       // solar cell grid lines
    v: '#6a5a86',                                                                       // Webb's sunshield, underside
    R: '#c8102e',                                                                       // the Roadster's cherry red
    x: '#2a2a30', e: '#9fd8ff', E: '#4a8fd6', o: '#ff9a3c', O: '#ff5a2a',                             // black (shields, RTGs, wheels), thruster glow
  };

  const CRAFT_ART = {
    jwst: [   // 18 gold hexagons, the secondary mirror on its three struts, the kite-shaped five-layer sunshield
      '.........m.........',
      '........mkm........',
      '.......m.k.m.......',
      '.....yygm.mggy.....',
      '....ygggyggyggg....',
      '...ygGgggyggGggg...',
      '...ggggyGkGyggggG..',
      '...ygGgggyggGgggG..',
      '....ggggyggyggGG...',
      '.....GgggGGgggG....',
      '.......GGdGG.......',
      '.........d.........',
      '....qqqqqqqqqqq....',
      '.qqqqqqqqqqqqqqqqq.',
      'qqqqqqqqqqqqqqqqqqq',
      '..QQQQQQQQQQQQQQQ..',
      '.....vvvvvvvvv.....',
    ],
    voyager: [   // the 3.7 m white dish over the ten-sided bus; magnetometer boom right, RTGs down-left, science platform
      '.....swwwwwwwwws.......',
      '....swwwwwwwwwwws......',
      '.....lsssssssssl.......',
      '.........mkm...........',
      '........lgGgl..........',
      '.mmmmmmmmgGGgmmmmmmmmmm',
      '........lgGgl..........',
      '.......dm.k.m..........',
      '......dm.....m.........',
      '....xxm.......mg.......',
      '...xxx.........gl......',
      '..xxx..................',
    ],
    newHorizons: [   // gold triangle body, white dish on top, the black RTG sticking out
      '......swwwwws.......',
      '.....wwwwwwwww......',
      '......lsssssl.......',
      '........mkm.........',
      '.......ygggy........',
      '......ygggggg.......',
      '.....yggggGgGg......',
      '....ygggGgggGGG.....',
      '...yggggggGGGGGxxxxx',
      '..GGGGGGGGGGGGGxxxxx',
    ],
    parker: [   // the white heat shield facing the Sun (up), the bus in its shadow, small blue arrays folded back
      '.....mswwwwwwwsm.....',
      '...mswwwwwwwwwwwsm...',
      '....mmmmmmmmmmmmm....',
      '.........d.d.........',
      '........dlslld.......',
      '..PpP...dgggGd...PpP.',
      '...Ppbb.dgGgGd.bbpP..',
      '.......bdgggGdb......',
      '........ddmdd........',
      '..........k..........',
    ],
    juno: [   // seen from above: three long blue solar arms around the hexagonal body and its white dish
      '..........PpP..........',
      '..........pPp..........',
      '..........PpP..........',
      '..........pPp..........',
      '..........PpP..........',
      '.........gswsg.........',
      '........gswwwsg........',
      '........gswkwsg........',
      '.......PpGswsGpP.......',
      '.....PpPp.GGG.pPpP.....',
      '...PpPp.........pPpPm..',
      '.PpPp.............pPpm.',
    ],
    clipper: [   // NASA's biggest planetary craft: two huge five-panel arrays, the tall body, the 3 m dish
      '...............swws................',
      '..............swwwws...............',
      '...............lssl................',
      'PpPpPpPpPpPpP...ggg...PpPpPpPpPpPpP',
      'pbpbpbpbpbpbpmmmgGgmmmpbpbpbpbpbpbp',
      'PpPpPpPpPpPpP...ggg...PpPpPpPpPpPpP',
      '................GGG................',
      '.................k.................',
    ],
    soho: [   // the gold service module, two blue wings, the white payload module on top
      '......lswwwwsl......',
      '......swwwwwws......',
      '......lsssssml......',
      'PpPpP.ygggggGG.PpPpP',
      'pbpbpmgggGgggGmpbpbp',
      'PpPpP.ggGgggGG.PpPpP',
      '......GGGGGGGG......',
      '........k..k........',
    ],
    euclid: [   // a silver telescope tube behind a sunshield of solar cells
      '......PpPp.......',
      '....wwbPpbPp.....',
      '...wsslPpbPpd....',
      '...wsslPpbPpd....',
      '...wsslPpbPpd....',
      '...wsslPpbPpd....',
      '...wsslPpbPpd....',
      '....lllPpbPpd....',
      '...ggggGGGGGG....',
      '...gggGGGGGGG....',
      '....d......d.....',
    ],
    solarOrbiter: [   // the black heat shield facing the Sun (left), the body, two long arrays, the boom
      'xx........................',
      'xxx.......PpPpPpPp........',
      'xxxdgggGd.pbpbpbpb........',
      'xxxdggGGdmmmmmmmmmmmmmmmmm',
      'xxxdgGGGd.pbpbpbpb........',
      'xxx.......PpPpPpPp........',
      'xx......ws................',
    ],
    bepi: [   // the stack: transfer module with long arrays, the European orbiter with its radiator, Japan's octagon
      '.........ll...........',
      '.PpPpPp.dssd.nNnNnNn..',
      '.pbpbpbmdgGdmnbnbnbn..',
      '.PpPpPp.dssd.nNnNnNn..',
      '........lsswwl........',
      '.......wsswwwsw.......',
      '........ggGGg.........',
      '........ddmdd.........',
      '.........eEe..........',
    ],
    juice: [   // ten big panels in a cross, the gold body, the white dish and the 10.6 m magnetometer boom
      '..........PpP...........',
      '..........pbp...........',
      '..........PpP...........',
      '........swwws...........',
      'PpPpPpPp.gGg.PpPpPpPmmmm',
      'pbpbpbpbmgGGmpbpbpbpm...',
      'PpPpPpPp.GGG.PpPpPpP....',
      '..........PpP...........',
      '..........pbp...........',
      '..........PpP...........',
    ],
    lucy: [   // two round solar arrays, 7 m across each, either side of the body and its dish
      '....PpPp.........PpPp....',
      '..PpPbPpPp.....PpPbPpPp..',
      '.PpbPpPbpPp.ws.PpbPpPbpPp',
      '.pPpPbPpPpPmggmpPpPbPpPpP',
      '.PpbPpPbpPp.GG.PpbPpPbpPp',
      '..PpPbPpPp.....PpPbPpPp..',
      '....PpPp.........PpPp....',
    ],
    psyche: [   // the box body, two X-shaped five-panel arrays, and the blue glow of its electric thrusters
      'PpP....................PpP',
      'pPpP..................PpPp',
      '..PpPp......ww......pPpP..',
      '....pPpPmmggggggmmPpPp....',
      '..PpPp.....gGGGg....pPpP..',
      'pPpP.......GGGGG......PpPp',
      'PpP.........eEe........PpP',
      '...........eEEEe..........',
      '............eEe...........',
    ],
    apex: [   // the box body, two arrays, the white dish, and the TAGSAM sampling arm reaching down
      '..........swws..........',
      '.........swwwws.........',
      'PpPpPpP...lssl...PpPpPpP',
      'pbpbpbpmmgggGGmmmpbpbpbp',
      'PpPpPpP..ggGGGG..PpPpPpP',
      '.........GGGGGG.........',
      '..........d...m.........',
      '..........d....m........',
      '..........d.....m.......',
      '.........lml.....s......',
    ],
    mro: [   // the 3 m dish on top, the gold body, two big solar arrays, the HiRISE camera
      '.......swwwwwwws........',
      '......swwwwwwwwws.......',
      '.......lsssssssl........',
      '...........d............',
      'PpPpPpPp.lggGgl.PpPpPpPp',
      'pbpbpbpbmggGGGGmpbpbpbpb',
      'PpPpPpPp.ggGGGG.PpPpPpPp',
      '..........wsl...........',
      '..........lll...........',
    ],
    odyssey: [   // one solar wing, the gold box, the white dish, and the long gamma-ray spectrometer boom
      '..............ws..........',
      '.............swws.........',
      'PpPpPpPpP....lll..........',
      'pbpbpbpbpmmmggGGgmmmmmmmlm',
      'PpPpPpPpP....gGGG.........',
      '.............GGGG.........',
      '..............k...........',
    ],
    mex: [   // a gold cube with two wings, a white dish, and the radar's long thin antennas
      '...........m...........',
      '..........m.......m....',
      '.........m.......m.....',
      'PpPpPp..ygggG...m......',
      'pbpbpbmmgggGGmmPpPpPp..',
      'PpPpPp..gGGGGm.pbpbpb..',
      '........GGGG.m.PpPpPp..',
      '.......lws....m........',
      '..............m........',
    ],
    tgo: [   // a big box, two long arrays, a dish; it sniffs Mars's air
      '..........lws...........',
      '..........sww...........',
      'PpPpPpPp.lllllll.PpPpPpP',
      'pbpbpbpbmsgggggGmpbpbpbp',
      'PpPpPpPp.sggGGGG.PpPpPpP',
      '.........sGGGGGG........',
      '..........GGGGG.........',
      '.........k....k.........',
    ],
    curiosity: [   // six wheels on rocker-bogie arms, white body, mast and camera head, the finned power unit at the back
      '..............lwwl..',
      '...............mk...',
      '...............m....',
      '...............m....',
      'mm....lsl......m....',
      'mmmwwwwwwwwwwwwwlll.',
      'mm.ssssssssssssss.ly',
      '...mmmmmmmmmmmmmm.gy',
      '..mm...mmm....mm....',
      '.xxx..xxx....xxx....',
      '.xmx..xmx....xmx....',
      '.xxx..xxx....xxx....',
    ],
    zhurong: [   // China's rover: four blue solar panels spread like butterfly wings, a tall mast with cameras
      '...........lwl.......',
      '............m........',
      '............m........',
      'PPP.........m.....PPP',
      '.ppppp....pppp..ppppp',
      '......sssssssss......',
      '......lllllllll......',
      '.....mmmmmmmmmmm.....',
      '....xx...xx...xx.....',
      '....xm...xm...xm.....',
    ],
    lunokhod: [   // Lunokhod 1: the tub on eight wire wheels, its lid swung open showing the solar cells, the spike antenna
      'Pp................w.',
      '.pP.......lw......l.',
      '..pP......l.......l.',
      '...pPsssssssssssssss',
      '....lllllllllllllkl.',
      '.....mmmmmmmmmmmk...',
      '...ddddddddddddddd..',
      '...xx..xx..xx..xx...',
      '...xl..xl..xl..xl...',
    ],
    yutu2: [   // Yutu-2: a gold box on six wheels, one solar wing out to the side, one tilted up, the camera mast
      '............lwl....',
      '.............m.....',
      '.............m.....',
      '..........P..m.....',
      '........Pp...m.....',
      '......Pp.....m.....',
      'PpPpPpyyyyyyyyyy...',
      '......gggggggggg...',
      '......GGGGGGGGGG...',
      '.....mmmmmmmmmmmm..',
      '.....xx...xx...xx..',
      '.....xm...xm...xm..',
    ],
    spirit: [   // a Mars Exploration Rover: the wide flat solar deck, the camera mast, six wheels
      '..........lwl......',
      '...........m.......',
      '..l........m.......',
      '..m.sl.....m.......',
      'PpPpPpPpPpPpPpPpPpP',
      '.....wwwwwwwww.....',
      '.....sssssssss.....',
      '....mmmmmmmmmmm....',
      '...xx...xx...xx....',
      '...xm...xm...xm....',
    ],
    opportunity: [   // Spirit's twin, its solar deck dusty red-brown before a gust of wind cleans it
      '..........lwl......',
      '...........m.......',
      '..l........m.......',
      '..m.sl.....m.......',
      'rrPprrPprrPprrPprrP',
      '.....wwwwwwwww.....',
      '.....sssssssss.....',
      '....mmmmmmmmmmm....',
      '...xx...xx...xx....',
      '...xm...xm...xm....',
    ],
    hailmary: [   // a nod to Project Hail Mary: the long ship, crew module at the front, Astrophage engines at the back
      '.........m..........',
      'oo.mmmmmmlsssssww...',
      'Oollllllllsssssswwk.',
      'oo.mmmmmmlsssssww...',
      '.........m..........',
    ],
    hubble: [   // the silver tube with its open aperture door, two blue solar wings, the high-gain antennas
      'PpP..............PpP',
      'pbp..lssssssssw..pbp',
      'PpPmlsssssssssskmPpP',
      'pbp.lllllllllllk.pbp',
      'PpP..mm......mm..PpP',
      '.....s........s.....',
    ],
    sojourner: [   // the first Mars rover: six small wheels, a flat solar panel on top, its antenna
      '.m.........',
      '.m.........',
      'PpPpPpPpPp.',
      '.sssssssg..',
      '.lllllllg..',
      'xx..xx..xx.',
      'xm..xm..xm.',
    ],
    perseverance: [   // like Curiosity (its twin design) with the Ingenuity helicopter beside it
      '..............lwwl..........',
      '...............mk...........',
      '...............m.....wwwwww.',
      '...............m........m...',
      'mm....lsl......m.......dmd..',
      'mmmwwwwwwwwwwwwwlll....lml..',
      'mm.ssssssssssssss.ly..m...m.',
      '...mmmmmmmmmmmmmm.gy.m.....m',
      '..mm...mmm....mm............',
      '.xxx..xxx....xxx............',
      '.xmx..xmx....xmx............',
      '.xxx..xxx....xxx............',
    ],
    iss: [   // eight copper solar wings on the long truss, white radiators, the modules in the middle
      'cCcC.cCcC.............cCcC.cCcC',
      'CcCc.CcCc.............CcCc.CcCc',
      'cCcC.cCcC.............cCcC.cCcC',
      'CcCc.CcCc.............CcCc.CcCc',
      'mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      'cCcC.cCcC...lwwwwwl...cCcC.cCcC',
      'CcCc.CcCc..swwlwwws...CcCc.CcCc',
      'cCcC.cCcC....sws......cCcC.cCcC',
      'CcCc.CcCc.....w.......CcCc.CcCc',
    ],
    // The launch-site eggs (47j-launch-sites.js): one craft each programme is known for, simple shapes only.
    sputnik: [   // Sputnik 1: a polished sphere trailing four long whip antennas
      '.lwl............',
      'lwwsl...........',
      'lwssm...........',
      '.lsmmm..........',
      '..m.m.mmm.......',
      '...m.m...mmmm...',
      '....m.mm.....mmm',
      '.....m..mmmm....',
    ],
    hayabusa2: [   // Hayabusa2: a gold box between two solar wings, two dish antennas on top, the sampler horn below
      '.......lw.wl.......',
      '......lwwlwwl......',
      'PpPpPpPyyyyyPpPpPpP',
      'PpPpPpPgggggPpPpPpP',
      '.......GGGGG.......',
      '.........m.........',
      '.........m.........',
      '.........l.........',
    ],
    vikram: [   // Chandrayaan-3's Vikram lander: a gold box on four legs, a solar panel on its side
      '.....lwl.....',
      '..yyyyyyyyy..',
      '..gggggggggN.',
      '..GGGGGGGGGn.',
      '..ggggggggg..',
      '.m..m...m..m.',
      'm...m...m...m',
      'l...l...l...l',
    ],
    roadster: [   // the Tesla Roadster (HX-2): the red car, its windscreen, Starman in his white suit at the wheel
      '.......ww.......',
      '.......wk.......',
      '...RRRRwweRR....',
      '..RRRRRRRRRRRRR.',
      '.RRRRRRRRRRRRRRR',
      '..xx.......xx...',
    ],
    dragon: [   // Crew Dragon: the white capsule, its dark band, the trunk with its black solar cells
      '.....l.....',
      '....lwl....',
      '...wwwwl...',
      '..wwwwwwl..',
      '.wwwwwwwwl.',
      '.kkkkkkkkk.',
      '.wwwwwwwww.',
      '.wwkkkkkww.',
      '.wwwwwwwww.',
    ],
  };

  // Spacecraft name (data/spacecraft.js, rovers) -> sprite.
  const CRAFT_SPRITE = {
    'Voyager 1': 'voyager', 'Voyager 2': 'voyager', 'New Horizons': 'newHorizons',
    'James Webb Space Telescope': 'jwst', Euclid: 'euclid', SOHO: 'soho', 'Parker Solar Probe': 'parker',
    'Solar Orbiter': 'solarOrbiter', BepiColombo: 'bepi', Juno: 'juno', 'Europa Clipper': 'clipper',
    JUICE: 'juice', Lucy: 'lucy', Psyche: 'psyche', 'OSIRIS-APEX': 'apex',
    'Mars Reconnaissance Orbiter': 'mro', 'Mars Odyssey': 'odyssey', 'Mars Express': 'mex',
    'ExoMars Trace Gas Orbiter': 'tgo', Curiosity: 'curiosity', Perseverance: 'perseverance', Sojourner: 'sojourner', Spirit: 'spirit', Opportunity: 'opportunity', Zhurong: 'zhurong',
  };

  const spriteSize = key => [CRAFT_ART[key][0].length, CRAFT_ART[key].length];

  // Draw sprite `key` with its top-left at (x, y), `px` canvas pixels per art pixel.
  function craftSprite(ctx, key, x, y, px = 1) {
    const art = CRAFT_ART[key];
    if (!art) return;
    art.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      ctx.fillStyle = CRAFT_INK[ch];
      ctx.fillRect(x + i * px, y + j * px, px, px);
    }));
  }

  // Fill every <canvas data-sprite="key"> inside `root` (the info panel's icons), scaled to fit.
  function paintSpriteIcons(root) {
    root.querySelectorAll('canvas[data-sprite]').forEach(c => {
      const key = c.dataset.sprite;
      if (!CRAFT_ART[key]) return;
      const [w, h] = spriteSize(key);
      const px = Math.max(1, Math.min(Math.floor(c.width / w), Math.floor(c.height / h)));
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      craftSprite(ctx, key, Math.floor((c.width - w * px) / 2), Math.floor((c.height - h * px) / 2), px);
    });
  }
  const spriteIcon = key => (CRAFT_ART[key] ? `<canvas class="craft-icon" width="50" height="22" data-sprite="${esc(key)}" aria-hidden="true"></canvas>` : '');

  // ---------------------------------------------------------------- easter egg: the Kepler telescope
  // A tiny pixel Kepler sits in the map's empty top-left corner, looking at its field; click it (or
  // search "Kepler" / "telescope" / "goodnight Kepler") for its story: the mission replayed on its
  // Earth-trailing orbit around the Sun. Hand-drawn, not traced from a photo.
  const KEPLER_QUERY = /^(the )?(kepler( space telescope| telescope| spacecraft| mission)?|space telescope|telescope|goodnight,? kepler)$/i;

  // Side view, aperture to the right: solar array on the sun side (top), photometer tube with its
  // slanted sunshade, gold-foil bus and antenna at the back.
  const KEPLER_ART = [
    '.....PPPPPPPPPPPPP....',
    '.....pgpgpgpgpgpgpp...',
    '..bb.ppppppppppppppp..',
    '.bBBBwwwwwwwwwwwwwwwww',
    '.bBBBwWWWwwwwwwwwwwwwk',
    '.bBBBwwwwwwwwwwwwwwwkk',
    '.bBBBssssssssssssssk..',
    '..bb.sssssssssssssk...',
    '..e...................',
    '.eee..................',
  ];
  const KEPLER_INK = {   // colours from NASA's picture (pixel-art/references/spacecraft/kepler.jpg)
    P: '#5a6488', p: '#262b44', g: '#151a2c',     // dark solar array: lit edge, cells, cell gaps
    w: '#d9a441', W: '#f3d27a', s: '#9c6b22',     // photometer tube in gold foil: lit side, glint, shade
    k: '#141a33',                                 // inside the sunshade
    b: '#c8ccd4', B: '#6c7280', e: '#eef2f8',     // silver bus, its shadow, antenna
  };
  const KEPLER_W = KEPLER_ART[0].length, KEPLER_H = KEPLER_ART.length;
  const KEPLER_SPOT = { x: 5, y: 7 };   // map pixels at zoom 1: the field leaves this corner empty

  // Draw the sprite at (x, y), `px` canvas pixels per art pixel; `glint` (0..1, or null) runs a
  // highlight along the solar array.
  function keplerSprite(ctx, x, y, px, glint) {
    const gx = glint == null ? -9 : 5 + Math.round(glint * 13);
    KEPLER_ART.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      ctx.fillStyle = j < 2 && Math.abs(i - gx) < 1 ? '#e8f4ff' : KEPLER_INK[ch];
      ctx.fillRect(x + i * px, y + j * px, px, px);
    }));
  }

  const keplerOnMap = () => view.zoom === 1 && !depth;
  function overKepler(evt) {
    if (!keplerOnMap()) return false;
    const [x, y] = canvasPoint(evt);
    return x >= KEPLER_SPOT.x - 3 && x <= KEPLER_SPOT.x + KEPLER_W + 3 &&
           y >= KEPLER_SPOT.y - 3 && y <= KEPLER_SPOT.y + KEPLER_H + 3;
  }

  // On the map (called from drawMap, ~8 fps): the sprite, a faint dotted view cone toward the
  // field, and a glint across the panels every few seconds.
  function drawKeplerOnMap(t) {
    if (!keplerOnMap()) return;
    const { x, y } = KEPLER_SPOT, ax = x + KEPLER_W, ay = y + 5;
    mctx.fillStyle = '#2b3566';
    for (const turn of [-0.22, 0.22]) {
      const a = Math.atan2(MH / 2 - ay, MW / 2 - ax) + turn;
      for (let d = 3; d <= 15; d += 3) mctx.fillRect(Math.round(ax + d * Math.cos(a)), Math.round(ay + d * Math.sin(a)), 1, 1);
    }
    const cycle = (t / 1000) % 5;   // a 1-second sweep every 5 seconds
    keplerSprite(mctx, x, y, 1, REDUCED_MOTION || cycle > 1 ? null : cycle);
  }

  // The mission on its orbit. Kepler trailed Earth around the Sun and fell slowly behind, about
  // 1 AU away by the end (NASA); the drift here is a steady rate that ends there (illustrative).
  const MISSION = { start: 2009.18, end: 2018.87, wheels: 2013.37, k2: 2014.4 };
  const DRIFT_PER_YEAR = 2 * Math.asin(0.5) / (MISSION.end - MISSION.start);   // chord 1 AU at the end
  const KEPLER_LOOP_S = 22, KEPLER_HOLD_S = 4;   // replay speed, then a pause on the last frame

  function missionYear(seconds) {
    if (REDUCED_MOTION) return MISSION.end;
    const s = seconds % (KEPLER_LOOP_S + KEPLER_HOLD_S);
    return MISSION.start + (MISSION.end - MISSION.start) * Math.min(1, s / KEPLER_LOOP_S);
  }

  function drawKeplerStory(seconds) {
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 60; k++) {
      sctx.fillStyle = k % 7 === 0 ? '#4a5590' : '#1e2550';
      sctx.fillRect(Math.floor(hash('kb' + k) * SW), Math.floor(hash('ky' + k) * SH), 1, 1);
    }
    const year = missionYear(seconds), done = year >= MISSION.end;
    const yrs = year - MISSION.start;

    // Left: the Sun, Earth's orbit, Earth and Kepler (seen from above Earth's north pole).
    const sx = 62, sy = 64, R = 46, squash = 0.62;
    const at = a => [sx + R * Math.cos(a), sy - R * squash * Math.sin(a)];
    sctx.fillStyle = '#3a4888';
    for (let k = 0; k < 96; k += 2) {
      const [x, y] = at((k / 96) * 2 * Math.PI);
      sctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    disc(sctx, sx, sy, 5, '#ffd34d');
    const earthA = 2 * Math.PI * (yrs % 1) + 0.6, lag = DRIFT_PER_YEAR * yrs;
    sctx.fillStyle = '#8a6d1f';   // how far behind Earth Kepler has fallen
    for (let a = earthA - lag + 0.06; a < earthA - 0.06; a += 0.05) {
      const [x, y] = at(a);
      sctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    const [ex, ey] = at(earthA), [kx, ky] = at(earthA - lag);
    disc(sctx, ex, ey, 2, '#2f6fd0');
    sctx.fillStyle = '#4f9a46';
    sctx.fillRect(Math.round(ex), Math.round(ey) - 1, 1, 1);
    sctx.fillStyle = done ? '#6f86a8' : '#e8f4ff';
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) sctx.fillRect(Math.round(kx) + dx, Math.round(ky) + dy, 1, 1);
    pixelText(sctx, 'EARTH', Math.round(ex) + 4, Math.round(ey) - 2, '#9fd8ff');
    if (lag > 0.25) pixelText(sctx, 'KEPLER', Math.round(kx) + 4, Math.round(ky) - 2, '#ffd34d');
    pixelText(sctx, 'SUN', sx - 5, sy + 8, '#8a6d1f');

    // Right: the spacecraft itself, big, and what it was doing that year.
    const bx = 146, by = 10;
    keplerSprite(sctx, bx, by, 4, REDUCED_MOTION || done ? null : (seconds % 3) / 3);
    const phase = year < MISSION.wheels ? ['STARING AT', 'CYGNUS AND LYRA']
      : year < MISSION.k2 ? ['2 OF 4 WHEELS', 'FAILED. RETHINK']
      : !done ? ['K2 MISSION', 'ALONG THE ECLIPTIC']
      : ['OUT OF FUEL', 'GOODNIGHT KEPLER'];
    const tx = 140;
    pixelText(sctx, String(Math.floor(year)), tx, 56, '#ffd34d');
    pixelText(sctx, phase[0], tx, 66, '#c8d0ff');
    pixelText(sctx, phase[1], tx, 74, done ? '#ffd34d' : '#c8d0ff');
    pixelText(sctx, `${fmt(2 * Math.sin(lag / 2), 1)} AU FROM EARTH`, tx, 88, '#5a6a8a');

    // Bottom strip: the mission timeline.
    const H = SH - STRIP, x0 = 8, x1 = SW - 8, toX = y => x0 + (y - MISSION.start) / (MISSION.end - MISSION.start) * (x1 - x0);
    sctx.fillStyle = '#3a4888';
    sctx.fillRect(x0, H + 8, x1 - x0, 1);
    sctx.fillStyle = '#ff8c42';   // the second reaction wheel fails
    sctx.fillRect(Math.round(toX(MISSION.wheels)), H + 6, 1, 5);
    sctx.fillStyle = '#ffd34d';
    sctx.fillRect(Math.round(toX(year)) - 1, H + 6, 3, 5);
    pixelText(sctx, '2009', x0, H + 13, '#5a6a8a');
    pixelText(sctx, 'K2', Math.round(toX(MISSION.k2)) - 3, H + 13, '#5a6a8a');
    pixelText(sctx, '2018', x1 - textWidth('2018'), H + 13, '#5a6a8a');
  }

  function showKepler(updateHash = true) {
    selected = null;
    ++selectToken;
    title.textContent = 'THE KEPLER SPACE TELESCOPE';
    const confirmed = STARS.reduce((n, s) => n + (s[COL.nconf] || 0), 0);
    const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;
    info.innerHTML = `
      <p class="big">★ THE PLANET HUNTER ★</p>
      <p>Every star on this map was watched by one spacecraft. Kepler stared at the same patch of sky in Cygnus
         and Lyra for four years, measuring the brightness of about <b>150,000 stars</b> every 30 minutes, waiting
         for the tiny dips of planets passing in front of them. The drawing replays its mission on its orbit.</p>
      <ul class="facts">
        <li>Launched <b>7 March 2009</b> on a Delta II rocket from Cape Canaveral, Florida.</li>
        <li>Its camera had <b>42 CCDs and 95 megapixels</b> behind a 1.4 m mirror; the squares on the map are
            those chips (press CCDS).</li>
        <li>It didn't orbit Earth: it <b>trailed Earth around the Sun</b>, slowly falling behind, about
            151 million km (1 AU) from Earth by the end.</li>
        <li>In <b>2013</b> the second of its four reaction wheels failed and it could no longer hold still. Engineers
            balanced it against the pressure of sunlight instead: the <b>K2</b> mission (2014–2018) looked at fields
            along the ecliptic.</li>
        <li>Retired on <b>30 October 2018</b>, out of fuel. Its last commands were sent on 15 November 2018,
            the anniversary of Johannes Kepler's death: <b>"Goodnight Kepler"</b>.</li>
        <li>Thousands of planets confirmed from its data, ${fmt(confirmed)} of them around the stars on this map.</li>
      </ul>
      <p>${link(`${NASA_SCIENCE}mission/kepler/`, 'NASA: the Kepler mission')} ·
         ${link('https://exoplanetarchive.ipac.caltech.edu/', 'NASA Exoplanet Archive')} ·
         ${link('https://archive.stsci.edu/missions-and-data/kepler', 'Kepler data at MAST')}</p>
      <p class="note">Sources: NASA Kepler mission pages · the orbit drawing is illustrative (Kepler's drift is
        shown at a steady rate) · you found an easter egg!</p>`;
    setScene({ custom: drawKeplerStory });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#Kepler');
  }

  // ---------------------------------------------------------------- easter eggs: the five dwarf planets
  // Pluto, Ceres, Haumea, Makemake and Eris, the five the IAU recognises (docs/plans/WORLDS_MOONS_AND_SCREENS.md).
  // Searching one opens a close-up: the world turning, its known moons on (not-to-scale) orbits, and a card of
  // facts from NASA. Finding all five earns DWARF KING (48-gallery.js). Moon periods: NASA / JPL; Makemake's
  // moon's period is still uncertain.
  const DWARFS = {
    pluto: {
      name: 'Pluto', km: 2377, stretch: 1, art: (dx, dy, r, spin) => SOLAR_ART.pluto(dx, dy, r, spin),
      moons: [['CHARON', 6.387, '#9c958e', 2], ['STYX', 20.16, '#8f8a86', 1], ['NIX', 24.85, '#b5b0aa', 1],
              ['KERBEROS', 32.17, '#7f7a76', 1], ['HYDRA', 38.2, '#c2bdb6', 1]],
      url: `${NASA_SCIENCE}dwarf-planets/pluto/`,
      facts: [
        'Found by Clyde Tombaugh at Lowell Observatory in 1930, and counted as the ninth planet until 2006.',
        'About 2,377 km across, smaller than our Moon (3,475 km). It takes 248 years to circle the Sun, 30 to 49 times as far out as Earth.',
        'New Horizons flew past in July 2015 and found a heart-shaped plain of nitrogen ice (Tombaugh Regio) and mountains of water ice.',
        'Five moons. Charon is half Pluto\'s size, so the two circle a point in the space between them.',
      ],
    },
    ceres: {
      name: 'Ceres', km: 939, stretch: 1,
      art: (dx, dy, r, spin) => {   // grey, cratered, with Occator's bright salt spots turning into view
        const P = 4 * r + 2, u = (((dx + spin + P / 2) % P) + P) % P - P / 2;
        if (Math.hypot(u - r * 0.3, dy + r * 0.25) < Math.max(1, r * 0.09)) return '#ffffff';
        return hash(`ce${Math.floor((dx + spin) / 2)},${Math.floor(dy / 2)}`) < 0.22 ? '#6d6a66' : '#8f8b86';
      },
      moons: [],
      url: `${NASA_SCIENCE}dwarf-planets/ceres/`,
      facts: [
        'The first one found: Giuseppe Piazzi spotted it on 1 January 1801. It was called a planet, then an asteroid, and since 2006 a dwarf planet.',
        'About 940 km across, the largest object in the asteroid belt between Mars and Jupiter, and the only dwarf planet in the inner Solar System.',
        'NASA\'s Dawn orbited it from 2015 to 2018. The bright spots in Occator crater are salts (sodium carbonate) left behind by briny water from below.',
        'No known moons.',
      ],
    },
    haumea: {
      name: 'Haumea', km: 2322, stretch: 1.55,
      art: (dx, dy, r, spin) => {   // mottled grey-tan water ice (after NASA's Eyes on the Solar System), with its dark red spot
        const u = dx + spin * 0.7, lon = ((u % (4 * r)) + 4 * r) % (4 * r) - 2 * r;   // half a turn is on the far side
        if (Math.hypot(lon - r * 0.25, dy + r * 0.15) < r * 0.32) return hash(`hs${Math.floor(u)},${dy}`) < 0.3 ? '#8a6a5a' : '#7a5a4c';
        const m = hash(`ha${Math.floor(u / 2)},${Math.floor(dy / 2)}`);
        return m < 0.18 ? '#a39b8e' : m < 0.45 ? '#bdb5a8' : '#d2cbbf';
      },
      ring: '#a9a59c',
      // Hiʻiaka is the larger, farther moon; Namaka's orbit is tipped well away from Hiʻiaka's (the fifth value: tilt)
      moons: [['NAMAKA', 18.3, '#b8b2a8', 1, -0.55], ['HIIAKA', 49.5, '#dedad2', 2, 0.3]],
      url: `${NASA_SCIENCE}dwarf-planets/haumea/`,
      facts: [
        'It spins once every 3.9 hours, one of the fastest-spinning large objects known, which has stretched it into an egg about 2,300 km long and half as wide.',
        'A ring was discovered around it in 2017, when it passed in front of a star: the first ring found around a dwarf planet.',
        'Two moons, Hiʻiaka and Namaka, named after daughters of Haumea, the Hawaiian goddess of childbirth.',
        'Found in 2004 and 2005; credit is shared between teams in the United States and Spain. It takes about 284 years to circle the Sun.',
      ],
    },
    makemake: {
      name: 'Makemake', km: 1430, stretch: 1,
      art: (dx, dy, r, spin) => (hash(`mk${Math.floor((dx + spin) / 2)},${Math.floor(dy / 2)}`) < 0.3 ? '#9a5f45' : '#b97a58'),
      moons: [['MK2', 12.4, '#4a3a33', 1]],
      url: `${NASA_SCIENCE}dwarf-planets/makemake/`,
      facts: [
        'Found in 2005, shortly after Easter, by Mike Brown\'s team at Palomar Observatory, and named after Makemake, the creator god of Rapa Nui (Easter Island).',
        'About 1,430 km across, reddish-brown, with frozen methane on its surface. It takes about 305 years to circle the Sun.',
        'One small, dark moon, nicknamed MK2, spotted by the Hubble Space Telescope in 2016; its orbit is still uncertain (drawn here at about 12 days).',
      ],
    },
    eris: {
      name: 'Eris', km: 2326, stretch: 1,
      art: (dx, dy, r, spin) => (hash(`er${Math.floor((dx + spin) / 2)},${dy}`) < 0.15 ? '#d9d9de' : '#f4f4f6'),
      moons: [['DYSNOMIA', 15.79, '#8d8b88', 1]],
      url: `${NASA_SCIENCE}dwarf-planets/eris/`,
      facts: [
        'Found in 2005 (in pictures taken in 2003) by Mike Brown, Chad Trujillo and David Rabinowitz. A world about Pluto\'s size forced astronomers to define "planet": in 2006 the IAU did, and Pluto became a dwarf planet.',
        'About 2,326 km across, a little smaller than Pluto but about 27% more massive.',
        'One of the most reflective bodies in the Solar System, coated in frozen methane. Its orbit takes about 557 years and reaches more than twice as far out as Pluto\'s.',
        'One moon, Dysnomia, named after Eris\'s daughter in Greek myth, the spirit of lawlessness.',
      ],
    },
  };
  const DWARF_QUERY = /^(the )?(dwarf planet )?(pluto|ceres|haumea|makemake|eris)$/i;
  const dwarfFor = q => { const m = DWARF_QUERY.exec(q); return m ? m[3].toLowerCase() : null; };

  // A lit, possibly stretched (Haumea) pixel globe; the ring, if any, is split behind and in front.
  function dwarfBody(ctx, x, y, r, d, lx, ly, t) {
    const x0 = Math.round(x), y0 = Math.round(y), sx = d.stretch, spin = REDUCED_MOTION ? 0 : t * 1.5;
    const ring = d.ring ? [r * sx * 1.6, r * 0.55, d.ring] : null;
    if (ring) planetRing(ctx, x0, y0, ring[0], ring[1], ring[2], false);
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8) * sx);
      for (let dx = -w; dx <= w; dx++) {
        const lit = (dx / sx * lx + dy * ly) / (r + 0.5);
        const f = r < 8 ? (lit > 0.3 ? 1.15 : lit < -0.35 ? 0.45 : 0.9)
          : lit > 0.45 ? 1.12 : lit > 0.1 ? 1 : lit > -0.2 ? 0.85 : lit > -0.45 ? 0.62 : 0.42;
        ctx.fillStyle = shade(d.art(Math.round(dx / sx), dy, r, spin).toLowerCase(), f);
        ctx.fillRect(x0 + dx, y0 + dy, 1, 1);
      }
    }
    if (ring) planetRing(ctx, x0, y0, ring[0], ring[1], ring[2], true);
  }

  function drawDwarf(key, seconds) {
    const d = DWARFS[key], t = REDUCED_MOTION ? 0 : seconds;
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 70; k++) {
      sctx.fillStyle = k % 7 ? '#1e2550' : '#4a5590';
      sctx.fillRect(Math.floor(hash('dw' + k) * SW), Math.floor(hash('dv' + k) * SH), 1, 1);
    }
    const cx = Math.round(SW / 2), cy = Math.round(SH / 2) - 6, r = 22, FLAT = 0.45;
    const reach = (d.ring ? r * d.stretch * 1.6 : r * d.stretch) + 7;   // moons circle outside the globe (and ring)
    const orbit = k => reach + 12 * k;
    const onGlobe = (x, y, pad = 1) => ((x - cx) / (r * d.stretch + pad)) ** 2 + ((y - cy) / (r + pad)) ** 2 < 1;
    const onOrbit = (k, a) => {   // a point on moon k's orbit; an orbit can be tilted (its fifth value, radians)
      const tilt = d.moons[k][4] || 0, ox = orbit(k) * Math.cos(a), oy = orbit(k) * FLAT * Math.sin(a);
      return [cx + ox * Math.cos(tilt) - oy * Math.sin(tilt), cy + ox * Math.sin(tilt) + oy * Math.cos(tilt)];
    };
    d.moons.forEach((m, k) => {   // dotted orbits, broken where the globe hides them
      sctx.fillStyle = '#26305e';
      for (let a = 0; a < 2 * Math.PI; a += 0.1) {
        const [x, y] = onOrbit(k, a);
        if (!(Math.sin(a) < 0 && onGlobe(x, y))) sctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    });
    const placed = d.moons.map(([name, period, colour, size], k) => {
      const a = t * 2 / Math.sqrt(period) + hash(name) * 6.3, [x, y] = onOrbit(k, a);
      return { name, colour, size, x, y, behind: Math.sin(a) < 0 };
    });
    const moon = m => {
      if (m.behind && onGlobe(m.x, m.y)) return;   // hidden behind the world
      sctx.fillStyle = m.colour;
      sctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      const w = textWidth(m.name), lx = Math.round(Math.min(Math.max(1, m.x + 3), SW - w - 1)), ly = Math.round(m.y - 7);
      if (!onGlobe(lx, ly + 2, 3) && !onGlobe(lx + w, ly + 2, 3)) pixelText(sctx, m.name, lx, ly, '#7f8ab8');   // never over the globe
    };
    placed.filter(m => m.behind).forEach(moon);
    dwarfBody(sctx, cx, cy, r, d, -0.8, -0.5, t);
    placed.filter(m => !m.behind).forEach(moon);
    const label = `${d.name.toUpperCase()} · ${fmt(d.km)} KM`.replace(' · ', ' - ');
    pixelText(sctx, label, 4, SH - 18, '#ffd34d');
    pixelText(sctx, d.moons.length ? 'MOON ORBITS NOT TO SCALE' : 'NO KNOWN MOONS', 4, SH - 10, '#5a6a8a');
  }

  function showDwarf(key, updateHash = true) {
    const d = DWARFS[key];
    selected = null;
    ++selectToken;
    title.textContent = d.name.toUpperCase();
    const others = Object.keys(DWARFS).filter(k => k !== key)
      .map(k => (progress.eggs[k] ? `<b>${esc(DWARFS[k].name)}</b>` : '???')).join(', ');
    info.innerHTML = `
      <p class="big">★ DWARF PLANET ★</p>
      <ul class="facts">${d.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p>The other dwarf planets: ${others}. Find all five for <b>DWARF KING</b>.</p>
      <p class="note">Source: <a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">NASA: ${esc(d.name)}</a> ·
        the drawing is pixel art, not a photo · you found an easter egg!</p>`;
    setScene({ custom: seconds => drawDwarf(key, seconds) });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#' + d.name);
  }

  // ---------------------------------------------------------------- the lost astronaut and their wardrobe
  // The astronaut of LOST IN ORBIT (the empty system view, the UNIVERSE view's flare). Once caught, searching
  // "astronaut" visits them. The 2nd visit always brings an outfit, so players learn the game; after that each
  // visit rolls for one (at most every 15 minutes): rare finds, with the Texas cowboy hat (HOUSTON, WE HAVE A
  // PROBLEM) the rarest. Outfits you own can be worn from the card; whichever they wear shows everywhere they
  // appear. This part loads before 50-wiring.js, whose search can run while the page is still loading.
  const ASTRONAUT = ['.www.', 'wooow', 'wooow', '.www.', 'wwwww', 'wwwww', '.w.w.', '.w.w.'];
  // Hats: 7 x 4 art pixels over the helmet (the last row sits on the helmet's top).
  const OUTFITS = [
    // common
    { id: 'party', tier: 'common', name: 'party hat', rows: ['...y...', '..ppp..', '..pyp..', '.ppppp.'],
      caption: 'Somewhere in the universe it is always somebody\'s birthday.' },
    { id: 'cap', tier: 'common', name: 'NASA cap', rows: ['.......', '..uuu..', '..uwu..', '.uuuuuu'],
      caption: 'Standard issue, for the off-duty hours.' },
    { id: 'chef', tier: 'common', name: 'chef\'s hat', rows: ['.WWWWW.', '.WWWWW.', '..WWW..', '..mmm..'],
      caption: 'Space food has come a long way since the tubes and cubes of the 1960s.' },
    { id: 'headphones', tier: 'common', name: 'headphones', rows: ['.......', '..kkk..', '.k...k.', '.r...r.'],
      caption: 'Sound needs air to travel; inside the helmet, the music plays just fine.' },
    { id: 'beanie', tier: 'common', name: 'knit beanie', rows: ['...W...', '..rrr..', '.rrrrr.', '.WWWWW.'],
      caption: 'Out in the shade, a spacesuit has to keep its wearer warm.' },
    // rare
    { id: 'tophat', tier: 'rare', name: 'top hat', rows: ['..kkk..', '..kkk..', '..rrr..', '.kkkkk.'],
      caption: 'Dressed for a very formal spacewalk.' },
    { id: 'pirate', tier: 'rare', name: 'pirate hat', rows: ['.......', '..kkk..', '.kkWkk.', 'kkkkkkk'],
      caption: 'No survey has detected a space pirate. Yet.' },
    { id: 'propeller', tier: 'rare', name: 'propeller beanie', rows: ['.rrkuu.', '...k...', '..ryu..', '.rryuu.'],
      caption: 'A propeller does nothing in empty space: Mars\'s helicopter Ingenuity needed the thin Martian air to fly.' },
    { id: 'graduate', tier: 'rare', name: 'graduation cap', rows: ['...y...', 'kkkkkky', '..kkk.y', '......y'],
      caption: 'Graduated in Computer Vision (ITAI 1378), with honours in drifting.' },
    { id: 'flowers', tier: 'rare', name: 'flower crown', rows: ['.......', '.......', '.p.y.r.', 'gpgygrg'],
      caption: 'The first flower grown in space bloomed on the space station in January 2016: a zinnia.' },
    // epic
    { id: 'wizard', tier: 'epic', name: 'wizard hat', rows: ['...v...', '..vvv..', '..vyv..', '.vvvvv.'],
      caption: 'Any sufficiently advanced technology is indistinguishable from magic (Arthur C. Clarke).' },
    { id: 'viking', tier: 'epic', name: 'Viking helmet', rows: ['i.....i', 'i.mmm.i', '.immmi.', '.mmmmm.'],
      caption: 'NASA\'s first Mars landers, in 1976, were called Viking.' },
    { id: 'santa', tier: 'epic', name: 'Santa hat', rows: ['.....rW', '..rrrr.', '.rrrr..', '.WWWWW.'],
      caption: 'On Christmas Eve 1968, Apollo 8 sent home a reading from lunar orbit.' },
    { id: 'halo', tier: 'epic', name: 'halo', rows: ['..yyy..', '.y...y.', '..yyy..', '.......'],
      caption: 'Halos around the Sun and Moon are real: ice crystals in high clouds bend the light.' },
    // legendary
    { id: 'cowboy', tier: 'legendary', name: 'Texas cowboy hat', rows: ['.......', '..bbb..', '..kkk..', 'bbbbbbb'],
      caption: 'Mission Control for NASA\'s crewed flights is in Houston, Texas: the rarest find in the wardrobe.' },
    // special: not dropped, given for DWARF KING
    { id: 'crown', tier: 'special', name: 'dwarf king\'s crown', needs: 'dwarf-king', rows: ['.......', '.y.y.y.', '.yyyyy.', '.yrybg.'],
      caption: 'Crowned by all five dwarf planets: you found them.' },
  ];
  const OUTFIT_INK = { w: '#e6ecff', W: '#ffffff', o: '#ff9a3c', b: '#8a5a2b', k: '#1a1a24', y: '#ffd34d', p: '#ff6ec7',
                       r: '#e04a4a', g: '#4fd17a', u: '#3b8cff', v: '#8a5ad6', i: '#f0e6c8', m: '#9aa6b8' };
  // The drop table (the per-visit odds are shown to players on the card)
  const DROP_CHANCE = 0.5, DROP_COOLDOWN_MS = 15 * 60 * 1000, PITY_AFTER = 6;
  const TIER_WEIGHTS = [['common', 0.60], ['rare', 0.28], ['epic', 0.09], ['legendary', 0.03]];
  const TIER_WORD = { common: 'COMMON', rare: 'RARE', epic: 'EPIC', legendary: 'LEGENDARY', special: 'SPECIAL' };
  const DROPPABLE = OUTFITS.filter(o => o.tier !== 'special');

  const ASTRO_W = 21, ASTRO_H = 36;   // 7 x 12 art pixels at 3 x 3: hat rows on top of the 5 x 8 astronaut
  const astronautCanvases = new Map();
  function astronautSprite(outfitId = progress.outfit) {
    const outfit = OUTFITS.find(o => o.id === outfitId) || null, key = outfit ? outfit.id : '';
    if (!astronautCanvases.has(key)) {
      astronautCanvases.set(key, layer(ASTRO_W, ASTRO_H, put => {
        const art = (rows, x0, y0) => rows.forEach((row, r) => [...row].forEach((ch, c) => {
          if (ch === '.') return;
          for (let k = 0; k < 9; k++) put((x0 + c) * 3 + (k % 3), (y0 + r) * 3 + Math.floor(k / 3), OUTFIT_INK[ch]);
        }));
        art(ASTRONAUT, 1, 4);
        if (outfit) art(outfit.rows, 0, 1);
      }));
    }
    return astronautCanvases.get(key);
  }
  // The spin uses 24 frames turned once, in advance (15 degrees apart), each sampled pixel by pixel from the sprite,
  // instead of rotating the picture on every frame: the edges stay crisp instead of shimmering as it turns, and the
  // animation only copies a ready image. Frames are cached per outfit.
  const SPIN_STEPS = 24, PIVOT_X = ASTRO_W / 2, PIVOT_Y = 24;
  const SPIN_SIZE = 2 * Math.ceil(Math.hypot(Math.max(PIVOT_X, ASTRO_W - PIVOT_X), Math.max(PIVOT_Y, ASTRO_H - PIVOT_Y))) + 2;
  const spinCache = new Map();
  function astronautFrames(outfitId = progress.outfit) {
    const key = outfitId || '';
    if (spinCache.has(key)) return spinCache.get(key);
    const sprite = astronautSprite(outfitId);
    const src = sprite.getContext('2d').getImageData(0, 0, ASTRO_W, ASTRO_H).data;
    const frames = Array.from({ length: SPIN_STEPS }, (_, k) => {
      const a = (k / SPIN_STEPS) * 2 * Math.PI, cos = Math.cos(a), sin = Math.sin(a), half = SPIN_SIZE / 2;
      const out = document.createElement('canvas');
      out.width = out.height = SPIN_SIZE;
      const octx = out.getContext('2d'), img = octx.createImageData(SPIN_SIZE, SPIN_SIZE);
      for (let y = 0; y < SPIN_SIZE; y++) {
        for (let x = 0; x < SPIN_SIZE; x++) {   // where this pixel comes from, turned back by the angle
          const dx = x + 0.5 - half, dy = y + 0.5 - half;
          const sx = Math.floor(PIVOT_X + dx * cos + dy * sin), sy = Math.floor(PIVOT_Y - dx * sin + dy * cos);
          if (sx < 0 || sy < 0 || sx >= ASTRO_W || sy >= ASTRO_H) continue;
          const i = (sy * ASTRO_W + sx) * 4, o = (y * SPIN_SIZE + x) * 4;
          if (src[i + 3] < 128) continue;
          img.data[o] = src[i]; img.data[o + 1] = src[i + 1]; img.data[o + 2] = src[i + 2]; img.data[o + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      return out;
    });
    spinCache.set(key, frames);
    return frames;
  }
  function drawAstronaut(ctx, x, y, angle, scale = 1) {   // one ready-turned frame, so it stays solid and crisp at every angle
    const frames = astronautFrames();
    const k = ((Math.round(angle / (2 * Math.PI) * SPIN_STEPS) % SPIN_STEPS) + SPIN_STEPS) % SPIN_STEPS;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const s = SPIN_SIZE * scale;
    ctx.drawImage(frames[k], Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    ctx.restore();
  }

  // ---- a visit: maybe a new outfit
  function rollOutfit() {
    const owned = new Set(progress.outfits), unseen = list => list.filter(o => !owned.has(o.id));
    if (progress.astroDry >= PITY_AFTER) {   // bad-luck protection: something new, never the legendary hat
      const pool = unseen(DROPPABLE.filter(o => o.tier !== 'legendary'));
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    if (Math.random() >= DROP_CHANCE) return null;
    let r = Math.random(), tier = TIER_WEIGHTS[0][0];
    for (const [name, weight] of TIER_WEIGHTS) { if (r < weight) { tier = name; break; } r -= weight; }
    const inTier = DROPPABLE.filter(o => o.tier === tier), fresh = unseen(inTier);
    const pool = fresh.length ? fresh : inTier;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function visitAstronaut() {   // what this visit brings: { outfit, isNew, note }
    const now = Date.now(), day = new Date(now).toISOString().slice(0, 10);
    progress.astroVisits = (progress.astroVisits || 0) + 1;
    if (!progress.astroDays.includes(day)) progress.astroDays = [...progress.astroDays, day].slice(-30);
    const crown = OUTFITS.find(o => o.id === 'crown');
    if (progress.ach['dwarf-king'] && !progress.outfits.includes('crown')) return { outfit: crown, isNew: true };
    if (progress.astroVisits === 1) return { outfit: null, note: 'first' };
    let outfit = null;
    if (progress.astroVisits === 2) {   // always something on the 2nd visit, so the idea is clear
      const pool = DROPPABLE.filter(o => o.tier === 'common' && !progress.outfits.includes(o.id));
      outfit = pool[Math.floor(Math.random() * pool.length)] || DROPPABLE[0];
    } else if (now - (progress.astroLastRoll || 0) < DROP_COOLDOWN_MS) {
      return { outfit: null, note: 'soon' };
    } else {
      outfit = rollOutfit();
    }
    progress.astroLastRoll = now;
    const isNew = Boolean(outfit && !progress.outfits.includes(outfit.id));
    progress.astroDry = isNew ? 0 : (progress.astroDry || 0) + 1;
    return { outfit, isNew, note: outfit ? '' : 'nothing' };
  }
  function wardrobeAchievements() {
    const owned = OUTFITS.filter(o => progress.outfits.includes(o.id));
    if (owned.length) achieve('first-outfit');
    if (owned.some(o => o.tier === 'rare')) achieve('rare-threads');
    if (owned.some(o => o.tier === 'epic')) achieve('runway');
    if (owned.some(o => o.id === 'cowboy')) achieve('houston');
    if (owned.filter(o => o.tier !== 'special').length >= 7) achieve('walk-in-closet');
    if (DROPPABLE.every(o => progress.outfits.includes(o.id))) achieve('space-wardrobe');
    if (progress.astroDays.length >= 3) achieve('visiting-hours');
  }

  // "astronaut" (after LOST IN ORBIT): a visit.
  const ASTRO_QUERY = /^(the )?(lost )?(astronaut|spaceman|spacewoman|lost in orbit)$/i;
  function showAstronaut(updateHash = true) {
    const visit = visitAstronaut();
    if (visit.outfit) {
      progress.outfit = visit.outfit.id;
      if (!progress.outfits.includes(visit.outfit.id)) progress.outfits.push(visit.outfit.id);
    }
    saveProgress();
    wardrobeAchievements();
    selected = null;
    ++selectToken;
    title.textContent = 'LOST IN ORBIT';
    renderAstronautCard(visit);
    setScene({ custom: seconds => {
      const t = REDUCED_MOTION ? 0 : seconds;
      sctx.fillStyle = '#070b1a';
      sctx.fillRect(0, 0, SW, SH);
      for (let k = 0; k < 70; k++) {
        sctx.fillStyle = k % 6 ? '#1e2550' : '#4a5590';
        sctx.fillRect(Math.floor(hash('as' + k) * SW), Math.floor(hash('at' + k) * SH), 1, 1);
      }
      const cx = SW / 2 + 8 * Math.sin(t * 0.4), cy = SH / 2 + 4 * Math.cos(t * 0.3);
      sctx.fillStyle = '#4a5590';
      for (let k = 0; k < 30; k++) sctx.fillRect(Math.round(cx + 16 + k * 2), Math.round(cy + 14 + Math.sin(k / 3 + t * 1.5) * 3 + k * 0.5), 1, 1);
      drawAstronaut(sctx, cx, cy, t * 0.35, 2);
      const wearing = OUTFITS.find(o => o.id === progress.outfit);
      const label = wearing ? `${TIER_WORD[wearing.tier]}: ${wearing.name.toUpperCase().replace(/'/g, '')}` : 'NO OUTFIT YET';
      pixelText(sctx, label, Math.round((SW - textWidth(label)) / 2), SH - 14, wearing && wearing.tier === 'legendary' ? '#ffd34d' : '#c8d0ff');
    } });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#astronaut');
  }

  function renderAstronautCard(visit) {
    const wearing = OUTFITS.find(o => o.id === progress.outfit);
    const news = visit.note === 'first'
      ? 'They\'re just glad to see a friendly face. They have been rummaging through the supply crates, though: come back and see what turns up.'
      : visit.note === 'soon'
        ? `Still wearing ${wearing ? `the ${wearing.name}` : 'their plain suit'}. They're busy right now: come back in a little while.`
        : visit.note === 'wear'
          ? `Now wearing ${wearing ? `the <b>${esc(wearing.name)}</b>` : 'their plain suit'}.`
        : visit.note === 'nothing'
          ? `They tried something on, but went back to ${wearing ? `the ${wearing.name}` : 'the plain suit'}. Maybe next time.`
          : visit.isNew ? `New in the wardrobe: <b>${esc(visit.outfit.name)}</b> (${esc(TIER_WORD[visit.outfit.tier].toLowerCase())}). ${esc(visit.outfit.caption)}`
            : `The <b>${esc(visit.outfit.name)}</b> again: a favourite.`;
    const owned = OUTFITS.filter(o => progress.outfits.includes(o.id));
    const buttons = owned.map(o => `<button type="button" class="ghost outfit-pick" data-outfit="${esc(o.id)}"
        aria-pressed="${o.id === progress.outfit}">${esc(o.name)}</button>`).join(' ');
    info.innerHTML = `
      <p class="big">★ MISSION CONTROL, HOUSTON ★</p>
      <p>${news}</p>
      <p>Wardrobe: <b>${owned.filter(o => o.tier !== 'special').length} of ${DROPPABLE.length}</b> found by visiting${
         owned.some(o => o.tier === 'special') ? `, plus ${owned.filter(o => o.tier === 'special').map(o => `the <b>${esc(o.name)}</b>`).join(' and ')} (special)` : ''}.
         ${owned.length ? 'Choose what they wear:' : ''}</p>
      ${owned.length ? `<p class="outfit-picks">${buttons}<button type="button" class="ghost outfit-pick" data-outfit=""
        aria-pressed="${!progress.outfit}">plain suit</button></p>` : ''}
      <p class="note">Visit every so often: each visit (at most one every 15 minutes) has a 50% chance of an outfit.
        Of those: common 60%, rare 28%, epic 9%, legendary 3%. Six visits in a row with nothing new, and the next one
        brings something new. The real line from Apollo 13, on 13 April 1970, was "Houston, we've had a problem".</p>`;
    info.querySelectorAll('[data-outfit]').forEach(b => b.addEventListener('click', () => {
      progress.outfit = b.dataset.outfit;
      saveProgress();
      renderAstronautCard({ outfit: null, note: 'wear' });
    }));
  }

  // ---------------------------------------------------------------- easter egg: The Martian (a fan nod)
  // Andy Weir's 2011 novel and the 2015 film: an astronaut left behind at the Ares 3 base on Acidalia Planitia grows
  // potatoes to survive. Searching "martian man" opens a Mars farm in pixel art: the Hab, a glass biodome where potato
  // rows grow through a whole crop while an astronaut tends them (in whatever outfit they wear, 47c-astronaut.js),
  // solar panels and a rover. Watching a crop all the way to harvest earns SPACE FARMER. The Galleria card shows
  // NASA's real work on farming Mars as references (no film stills: those are the studio's). Rovers found by name
  // (Curiosity, Perseverance) roll by far off.
  const MARTIAN_QUERY = /^(the )?martian man$/i;   // the only way in: the Galleria clue points to it
  const CROP_MS = 60_000;   // one crop, sprout to harvest, in a minute of watching
  let martianSince = 0, cropDone = false;

  function drawMartianBase(ctx, w, h, t, growth) {
    const horizon = Math.round(h * 0.6);
    marsSky(ctx, w, horizon);   // shared with the rover scenes (47e-rovers.js)
    ctx.fillStyle = '#f6eedb';   // a small, pale Sun: Mars is half again as far out as Earth
    ctx.fillRect(Math.round(w * 0.82), Math.round(h * 0.12), 3, 3);
    for (let x = 0; x < w; x++) {   // far hills, then the rusty plain with rocks
      const hill = horizon - 3 - Math.round(4 * hash(`mh${x >> 3}`) + 2 * Math.sin(x / 9));
      ctx.fillStyle = '#9a5634';
      ctx.fillRect(x, hill, 1, horizon - hill);
    }
    // the plain (same rocks as before: seed 'm'), with the rovers you have found rolling by far off behind them
    marsGround(ctx, w, h, horizon, 'm', 90, () => drawFarRovers(ctx, w, horizon, t));
    const base = horizon + Math.round(h * 0.12);
    // the Hab: a squat white dome with an airlock and an antenna
    const hx = Math.round(w * 0.16), hw = Math.round(w * 0.2), hh = Math.round(h * 0.13);
    for (let dx = -hw / 2; dx <= hw / 2; dx++) {
      const top = Math.round(hh * Math.sqrt(1 - (2 * dx / hw) ** 2));
      ctx.fillStyle = dx > hw * 0.15 ? '#c4beb3' : '#ece8e0';
      ctx.fillRect(hx + dx, base - top, 1, top);
    }
    ctx.fillStyle = '#d9d4ca'; ctx.fillRect(hx - hw / 2 - 5, base - 7, 6, 7);   // airlock
    ctx.fillStyle = '#5d6878'; ctx.fillRect(hx - hw / 2 - 4, base - 5, 2, 5);
    ctx.fillStyle = '#8a8f9a'; ctx.fillRect(hx + 2, base - hh - 6, 1, 6); ctx.fillRect(hx + 1, base - hh - 6, 3, 1);
    // a pressurised tunnel to the biodome
    const dx0 = Math.round(w * 0.56), dr = Math.round(w * 0.2), dh = Math.round(h * 0.2);
    ctx.fillStyle = '#d9d4ca';
    ctx.fillRect(hx + hw / 2, base - 3, dx0 - dr - hx - hw / 2, 3);
    // the biodome: soil rows and potato plants under glass
    for (let r = 0; r < 3; r++) {
      const y = base - 2 - r * 4;
      const span = Math.round(dr * Math.sqrt(1 - ((r * 4 + 2) / dh) ** 2)) - 3;
      ctx.fillStyle = '#5a3a28';
      ctx.fillRect(dx0 - span, y, 2 * span, 2);
      for (let x = dx0 - span + 2; x < dx0 + span - 1; x += 4) {
        const g = Math.min(1, growth * (0.8 + 0.4 * hash(`pl${r}${x}`)));
        const tall = Math.round(g * 3);
        if (g < 0.08) continue;
        ctx.fillStyle = g < 0.4 ? '#7fd17a' : '#3f9a4a';
        ctx.fillRect(x, y - tall, 1, tall);
        if (g > 0.5) { ctx.fillRect(x - 1, y - tall + 1, 1, 1); ctx.fillRect(x + 1, y - tall + 1, 1, 1); }
        if (g > 0.85 && hash(`fl${r}${x}`) < 0.5) { ctx.fillStyle = '#f4f0ff'; ctx.fillRect(x, y - tall - 1, 1, 1); }   // flowers
      }
    }
    const walk = REDUCED_MOTION ? 0 : Math.sin(t * 0.35);   // the farmer walks the rows, kneeling now and then
    const kneel = !REDUCED_MOTION && Math.abs(Math.cos(t * 0.35)) > 0.97;
    drawAstronaut(ctx, dx0 + walk * (dr - 12), base - (kneel ? 6 : 9), 0, w >= 200 ? 2 / 3 : 1 / 3);   // smaller on the Galleria thumbnail
    for (let a = 0; a <= Math.PI; a += 0.02) {   // the glass: a faint fill and a bright rim with a highlight
      const x = Math.round(dx0 + dr * Math.cos(a)), y = Math.round(base - dh * Math.sin(a));
      ctx.fillStyle = a > 1.9 && a < 2.4 ? '#ffffff' : '#cfe8ff';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = 'rgba(207, 232, 255, 0.10)';
    for (let y = base - dh; y < base; y++) {
      const span = Math.round(dr * Math.sqrt(Math.max(0, 1 - ((base - y) / dh) ** 2)));
      ctx.fillRect(dx0 - span, y, 2 * span, 1);
    }
    // solar panels and a rover
    const px = Math.round(w * 0.82);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = '#2b3a7a'; ctx.fillRect(px + k * 9, base - 6, 7, 3);
      ctx.fillStyle = '#5a6a9a'; ctx.fillRect(px + k * 9, base - 6, 7, 1);
      ctx.fillStyle = '#8a8f9a'; ctx.fillRect(px + k * 9 + 3, base - 3, 1, 3);
    }
    // Pathfinder and Sojourner, dug up and brought back to the Hab to talk to Earth (47e-rovers.js)
    const big = w >= 200 ? 1 : 0.5;
    if (big === 1) { drawPathfinder(ctx, Math.round(w * 0.1), base + Math.round(h * 0.2), 1); drawSojourner(ctx, Math.round(w * 0.1) + 18, base + Math.round(h * 0.2), 1, t, false); }
    const rx = Math.round(w * 0.36), ry = base + Math.round(h * 0.12);
    ctx.fillStyle = '#ece8e0'; ctx.fillRect(rx, ry - 6, 14, 4);
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(rx + 10, ry - 5, 3, 2);
    ctx.fillStyle = '#2a2a30'; for (const k of [1, 6, 11]) ctx.fillRect(rx + k, ry - 2, 3, 2);
    return { base, horizon };
  }

  function showMartian(updateHash = true) {
    selected = null;
    ++selectToken;
    martianSince = performance.now();
    cropDone = false;
    title.textContent = 'MARTIAN MAN';
    info.innerHTML = `
      <p class="big">★ A FARM ON MARS ★</p>
      <p>A nod to Andy Weir's 2011 novel and Ridley Scott's 2015 film: an astronaut left behind at the Ares 3 base on
         Acidalia Planitia grows potatoes to stay alive, and calls Earth through the real Pathfinder lander of 1997.
         Watch the farm long enough to bring in a crop.</p>
      <h3 class="facts-title">THE REAL SCIENCE</h3>
      <ul class="facts">
        <li>Martian soil holds perchlorates, salts that are toxic to people, found by NASA's Phoenix lander in 2008: a real
          Mars farm would have to wash them out first.</li>
        <li>In 2016, NASA's Kennedy Space Center and Florida Tech grew crops in simulated Martian soil (the Galleria has
          the photo).</li>
        <li>On the International Space Station, astronauts first ate lettuce grown in space (NASA's Veggie garden) in
          August 2015, two months before the film opened.</li>
        <li>A day on Mars, a sol, lasts 24 hours 39 minutes; the thin air is about 95% carbon dioxide.</li>
        <li>Pathfinder landed in Ares Vallis on 4 July 1997; its Sojourner was the first rover on another planet.</li>
      </ul>
      <p class="note">A fan reference, not affiliated with the book's or the film's makers. The drawing is pixel art; the
        pictures in the Galleria are NASA's · you found an easter egg!</p>`;
    setScene({ custom: seconds => {
      const elapsed = performance.now() - martianSince;
      const growth = (elapsed % CROP_MS) / CROP_MS;
      if (!cropDone && elapsed >= CROP_MS) { cropDone = true; achieve('space-farmer'); }
      sctx.imageSmoothingEnabled = false;
      drawMartianBase(sctx, SW, SH, REDUCED_MOTION ? 0 : seconds, REDUCED_MOTION ? 0.9 : growth);
      pixelText(sctx, 'ACIDALIA PLANITIA', 4, SH - 10, '#fff1d6');
      const sol = `SOL ${1 + Math.floor(elapsed / 3000)}`, crop = `CROP ${Math.round(growth * 100)}%`;
      pixelText(sctx, sol, 4, 4, '#5a2a14');
      pixelText(sctx, crop, SW - textWidth(crop) - 4, SH - 10, '#fff1d6');
    } });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#martian-man');
  }

  // ---------------------------------------------------------------- easter eggs: the Mars rovers at work
  // Searching "curiosity" or "perseverance" (or "percy") opens the rover at work on Mars, animated like the Martian
  // farm (47d-martian.js): Curiosity climbing past Mount Sharp in Gale Crater, stopping to drill and to look around;
  // Perseverance by the old river delta in Jezero Crater, leaving sample tubes on the ground while the Ingenuity
  // helicopter takes off, flies and lands; "sojourner" or "pathfinder" the very first rover, rolling off its lander in
  // Ares Vallis in 1997. Rovers you have found also roll by behind the Martian farm, where Pathfinder sits outside the Hab.
  // The Moon's rovers (Lunokhod 1, Yutu-2) live in 47h-moon.js and use the same page.
  // "rovers" / "mars rovers" still shows where everything is in the Solar System (45-spaceflight.js).
  const ROVER_QUERY = /^(the )?(curiosity|perseverance|percy|sojourner|mars pathfinder|pathfinder|spirit|opportunity|oppy|zhurong|tianwen 1|tianwen|lunokhod 1|lunokhod|luna 17|yutu 2|yutu2|jade rabbit 2)( rover)?$/i;
  const ROVER_OF = { curiosity: 'curiosity', perseverance: 'perseverance', percy: 'perseverance', sojourner: 'sojourner',
                     'mars pathfinder': 'sojourner', pathfinder: 'sojourner', spirit: 'spirit', opportunity: 'opportunity', oppy: 'opportunity',
                     zhurong: 'zhurong', 'tianwen 1': 'zhurong', tianwen: 'zhurong',
                     'lunokhod 1': 'lunokhod', lunokhod: 'lunokhod', 'luna 17': 'lunokhod',   // the Moon (47h-moon.js)
                     'yutu 2': 'yutu2', yutu2: 'yutu2', 'jade rabbit 2': 'yutu2' };
  const roverFor = q => { const m = ROVER_QUERY.exec(q); return m ? ROVER_OF[m[2].toLowerCase()] : null; };
  const ROVER_INK = { body: '#ece8e0', shade: '#c4beb3', dark: '#2a2a30', hub: '#6f6a62', metal: '#8a8f9a', rtg: '#6f7d96', eye: '#151a2c', gold: '#d9b45a' };

  // A rover side-on, facing right, its wheels on the ground at (x, y); s: pixels per rover pixel.
  // pose: { drill: 0..1 (the arm reaching down to the rock), look: -1..1 (the mast head turning), moving }
  function drawRover(ctx, x, y, s, t, pose = {}) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (pose.moving && !REDUCED_MOTION ? Math.round(Math.sin(t * 6 + k * 2) * 0.6) : 0);   // rocker-bogie: each wheel rides its own bump
    for (const [k, wx] of [[0, -8], [1, -1], [2, 6]]) {   // three of the six wheels, with the rocker-bogie arms
      put(wx, -3 + bob(k), 3, 3, ROVER_INK.dark);
      put(wx + 1, -2 + bob(k), 1, 1, ROVER_INK.hub);
    }
    put(-7, -5, 15, 1, ROVER_INK.metal);   // the rocker and bogie arms
    put(-5, -4, 1, 1, ROVER_INK.metal); put(3, -4, 1, 1, ROVER_INK.metal);
    put(-8, -9, 16, 3, ROVER_INK.body);    // the body, with its shadowed underside
    put(-8, -6, 16, 1, ROVER_INK.shade);
    put(-12, -10, 4, 4, ROVER_INK.rtg);    // the nuclear power unit at the back, with its fins
    put(-13, -9, 1, 2, ROVER_INK.metal); put(-11, -11, 1, 1, ROVER_INK.metal);
    put(-4, -11, 4, 1, ROVER_INK.shade);   // the high-gain antenna, a flat disc
    put(-2, -10, 1, 1, ROVER_INK.metal);
    put(5, -18, 1, 9, ROVER_INK.metal);    // the mast
    const look = Math.round(pose.look || 0);
    put(3 + look, -21, 6, 3, ROVER_INK.body);   // the camera head, turning
    put(look < 0 ? 3 + look : 6 + look, -20, 2, 1, ROVER_INK.eye);
    const reach = pose.drill || 0;   // the arm: folded at the front, or reaching down to drill
    if (reach > 0) {
      put(8, -7, 3, 1, ROVER_INK.metal);
      put(11, -7, 1, Math.round(1 + reach * 5), ROVER_INK.metal);
      put(10, Math.round(-6 + reach * 5), 3, 2, ROVER_INK.gold);   // the turret with the drill
    } else {
      put(8, -8, 2, 1, ROVER_INK.metal); put(9, -10, 2, 2, ROVER_INK.gold);
    }
  }

  // A far-off rover, a few pixels long, for the Martian farm's horizon.
  function drawRoverTiny(ctx, x, y) {
    ctx.fillStyle = ROVER_INK.body; ctx.fillRect(x, y - 3, 6, 2);
    ctx.fillStyle = ROVER_INK.metal; ctx.fillRect(x + 4, y - 5, 1, 2);
    ctx.fillStyle = ROVER_INK.dark; ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); ctx.fillRect(x + 5, y - 1, 1, 1);
  }
  // From 47d-martian.js: rovers already found drive along the far plain, one behind the other.
  function drawFarRovers(ctx, w, horizon, t) {
    const found = ['sojourner', 'spirit', 'opportunity', 'curiosity', 'perseverance', 'zhurong'].filter(id => progress.eggs[id]);
    found.forEach((id, k) => {
      const x = Math.round(((t * 3 + k * (w + 40) / 2) % (w + 40)) - 20);
      drawRoverTiny(ctx, x, horizon + 3 + (k % 3));
    });
  }

  // Mars Pathfinder after landing, centred on (x, y) at ground level: three solar petals opened flat, the deflated
  // airbags bunched round them, the camera mast (IMP) in the middle and a ramp down to the ground.
  function drawPathfinder(ctx, x, y, s = 1) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    put(-11, -2, 22, 2, '#c4beb3');                  // deflated airbags, bunched under the petals
    put(-12, -1, 2, 1, '#9a948a'); put(10, -1, 2, 1, '#9a948a');
    put(-10, -3, 7, 1, '#2f4fae'); put(3, -3, 7, 1, '#2f4fae');   // the two side petals, solar cells up
    put(-10, -3, 1, 1, '#5d7bd6'); put(9, -3, 1, 1, '#5d7bd6');
    put(-3, -4, 6, 2, '#d9a441');                    // the base petal and the gold body
    put(-2, -5, 4, 1, '#9c6b22');
    put(0, -11, 1, 6, '#8a8f9a');                    // the camera mast
    put(-1, -12, 3, 1, '#eef2f8'); put(-1, -12, 1, 1, '#151a2c');
    put(3, -6, 1, 1, '#eef2f8'); put(4, -7, 2, 1, '#d6dae2');      // the low-gain antenna and the dish
    put(10, -2, 4, 1, '#7d8596');                    // the ramp down to the ground
  }
  // Sojourner: a microwave-oven-sized rover, six small wheels, a flat solar panel on top, its antenna whip.
  function drawSojourner(ctx, x, y, s, t, moving) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (moving && !REDUCED_MOTION ? Math.round(Math.sin(t * 7 + k * 2) * 0.5) : 0);
    for (const [k, wx] of [[0, -4], [1, -1], [2, 2]]) { put(wx, -2 + bob(k), 2, 2, '#2a2a30'); put(wx, -1 + bob(k), 1, 1, '#8a8f9a'); }
    put(-4, -4, 8, 2, '#d6dae2');                    // the body (the "warm electronics box")
    put(-4, -3, 8, 1, '#b8bfcc');
    put(-5, -5, 10, 1, '#2f4fae');                   // the solar panel on top
    put(-5, -5, 2, 1, '#5d7bd6');
    put(-4, -9, 1, 4, '#8a8f9a');                    // the antenna
    put(4, -4, 1, 2, '#d9a441');                     // the APXS on its little arm at the back
  }

  function drawSojournerScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // Twin Peaks, two small hills on the horizon, and the far plain of Ares Vallis
      const peak = Math.max(0, 1 - Math.abs(x - w * 0.62) / 18) * 14 + Math.max(0, 1 - Math.abs(x - w * 0.76) / 16) * 12;
      const top = horizon - 2 - Math.round(peak) - Math.round(1.5 * hash(`tp${x >> 3}`));
      ctx.fillStyle = peak > 0 ? '#a8643e' : '#9a5634';
      ctx.fillRect(x, top, 1, horizon - top);
    }
    marsGround(ctx, w, h, horizon, 'ares');
    for (let k = 0; k < 24; k++) {   // the flood plain is strewn with rocks
      const rx = Math.floor(hash(`ar${k}`) * w), ry = horizon + 6 + Math.floor(hash(`ay${k}`) * (h - horizon - 16));
      ctx.fillStyle = '#7d3b20'; ctx.fillRect(rx, ry, 2 + (k % 3), 2);
      ctx.fillStyle = '#c27c52'; ctx.fillRect(rx, ry, 1, 1);
    }
    const ground = h - 30, lx = Math.round(w * 0.3);
    drawPathfinder(ctx, lx, ground, 2);
    const yogi = Math.round(w * 0.78);   // the rock Yogi, its first big target
    ctx.fillStyle = '#7d3b20'; ctx.fillRect(yogi, ground - 9, 16, 9);
    ctx.fillStyle = '#9a5634'; ctx.fillRect(yogi + 2, ground - 11, 11, 2); ctx.fillRect(yogi, ground - 9, 3, 5);
    // Sojourner: down the ramp, across to Yogi, a pause to measure it with its APXS, then a slow way back
    const c = REDUCED_MOTION ? 0 : t % 28, x0 = lx + 28, x1 = yogi - 12;
    const f = c < 10 ? c / 10 : c < 18 ? 1 : 1 - (c - 18) / 10;
    const sx = Math.round(x0 + (x1 - x0) * f);
    for (let x = x0; x < sx - 8; x += 2) { ctx.fillStyle = '#9a4f2c'; ctx.fillRect(x, ground - 1, 1, 1); }   // its tracks
    drawSojourner(ctx, sx, ground, 2, t, c < 10 || c >= 18);
    pixelText(ctx, 'ARES VALLIS', 4, h - 10, '#fff1d6');
    pixelText(ctx, 'TWIN PEAKS', Math.round(w * 0.69) - 20, 4, '#5a2a14');
    pixelText(ctx, 'YOGI', yogi, ground - 20, '#fff1d6');
    const sol = `SOL ${Math.min(83, 1 + Math.floor((REDUCED_MOTION ? 0 : t) / 3))}`;
    pixelText(ctx, sol, w - textWidth(sol) - 4, h - 10, '#fff1d6');
  }

  // A Mars Exploration Rover (Spirit or Opportunity), facing right, wheels on the ground at (x, y): the wide, flat
  // solar deck, the mast with its panoramic camera, six wheels. dust 0..1 browns the solar cells; drag: a stuck front
  // wheel (Spirit, from 2006).
  function drawMER(ctx, x, y, s, t, { moving = false, dust = 0, drag = false } = {}) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (moving && !REDUCED_MOTION && !(drag && k === 2) ? Math.round(Math.sin(t * 6 + k * 2) * 0.5) : 0);
    for (const [k, wx] of [[0, -7], [1, -1], [2, 5]]) { put(wx, -3 + bob(k), 3, 3, '#2a2a30'); put(wx + 1, -2 + bob(k), 1, 1, '#8a8f9a'); }
    put(-6, -5, 13, 1, '#8a8f9a');                  // rocker-bogie
    put(-5, -8, 10, 3, '#ece8e0'); put(-5, -6, 10, 1, '#c4beb3');   // the body
    const cell = dust > 0.5 ? '#9a7a5a' : dust > 0.2 ? '#5d6a8a' : '#2f4fae';
    put(-11, -9, 22, 1, cell);                      // the wide solar deck ("wings")
    put(-11, -9, 3, 1, dust > 0.5 ? '#b08a62' : '#5d7bd6');
    put(4, -16, 1, 7, '#8a8f9a');                   // the mast and its camera head
    put(2, -18, 5, 2, '#ece8e0'); put(5, -17, 1, 1, '#151a2c'); put(3, -17, 1, 1, '#151a2c');
    put(-3, -12, 1, 3, '#8a8f9a');                  // the low-gain antenna
    put(-7, -11, 3, 1, '#d6dae2'); put(-6, -10, 1, 1, '#8a8f9a');   // the high-gain dish
  }

  function drawSpiritScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // the Columbia Hills, Husband Hill highest, inside Gusev Crater
      const hill = Math.max(0, 1 - Math.abs(x - w * 0.35) / (w * 0.22)) * 22 + Math.max(0, 1 - Math.abs(x - w * 0.62) / (w * 0.12)) * 10;
      const top = horizon - 2 - Math.round(hill) - Math.round(1.5 * hash(`gh${x >> 3}`));
      ctx.fillStyle = hill > 0 ? '#a8643e' : '#9a5634';
      ctx.fillRect(x, top, 1, horizon - top);
    }
    marsGround(ctx, w, h, horizon, 'gusev');
    if (!REDUCED_MOTION) {   // a dust devil wandering across the plain: a spinning, widening column of dust
      const dx = ((t * 6) % (w + 60)) - 30, base = horizon + 8;
      for (let k = 0; k < 26; k++) {
        const y = base - k, half = 1 + k * 0.25, a = t * 9 + k * 0.7;
        ctx.fillStyle = k % 3 ? 'rgba(230, 194, 154, 0.55)' : 'rgba(201, 154, 112, 0.6)';
        ctx.fillRect(Math.round(dx + Math.sin(a) * half), y, 1, 1);
        ctx.fillRect(Math.round(dx + Math.sin(a + Math.PI) * half), y, 1, 1);
      }
    }
    const ground = h - 30, c = REDUCED_MOTION ? 10 : t % 26;
    const x = Math.round(w + 30 - ((c / 26) * (w + 60)));   // driving backwards, to the left, dragging the stuck wheel
    for (let tx = x + 10; tx < w; tx += 2) {
      ctx.fillStyle = '#9a4f2c'; ctx.fillRect(tx, ground - 1, 1, 1);
      ctx.fillStyle = hash(`si${tx}`) < 0.6 ? '#f4f0e6' : '#d8d0c0'; ctx.fillRect(tx + 1, ground, 1, 1);   // the bright silica it dug up
    }
    drawMER(ctx, x, ground, 2, t, { moving: true, dust: 0.3, drag: true });
    pixelText(ctx, 'GUSEV CRATER', 4, h - 10, '#fff1d6');
    pixelText(ctx, 'HUSBAND HILL', Math.round(w * 0.35) - 24, 4, '#5a2a14');
    const sol = `SOL ${Math.min(2210, 1 + Math.floor((REDUCED_MOTION ? 0 : t) * 10))}`;
    pixelText(ctx, sol, w - textWidth(sol) - 4, h - 10, '#fff1d6');
  }

  function drawOpportunityScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // the far rim of Endeavour Crater, a low ridge across Meridiani Planum
      const top = horizon - 3 - Math.round(4 * Math.max(0, Math.sin(x / 30 + 1)) + 1.5 * hash(`er${x >> 3}`));
      ctx.fillStyle = '#9a5634'; ctx.fillRect(x, top, 1, horizon - top);
    }
    marsGround(ctx, w, h, horizon, 'meridiani');
    for (let k = 0; k < 70; k++) {   // "blueberries": little grey-blue balls of hematite, formed in water
      ctx.fillStyle = k % 4 ? '#5d6878' : '#7d8596';
      ctx.fillRect(Math.floor(hash(`bb${k}`) * w), horizon + 8 + Math.floor(hash(`bc${k}`) * (h - horizon - 12)), 1, 1);
    }
    const ground = h - 30, c = REDUCED_MOTION ? 14 : t % 28;
    const x = Math.round(-30 + (c / 28) * (w + 60));
    const gust = c > 12 && c < 16;   // a gust of wind sweeps the dust off its solar panels
    if (gust && !REDUCED_MOTION) {
      ctx.fillStyle = 'rgba(230, 194, 154, 0.7)';
      for (let k = 0; k < 18; k++) ctx.fillRect(Math.round(((t * 80 + k * 37) % w)), ground - 30 + (k * 7) % 26, 4, 1);
    }
    drawMER(ctx, x, ground, 2, t, { moving: true, dust: c < 14 ? 0.8 : 0 });
    pixelText(ctx, 'MERIDIANI PLANUM', 4, h - 10, '#fff1d6');
    pixelText(ctx, 'ENDEAVOUR CRATER', w - textWidth('ENDEAVOUR CRATER') - 4, 4, '#5a2a14');
    const sol = `SOL ${Math.min(5111, 1 + Math.floor((REDUCED_MOTION ? 0 : t) * 20))}`;
    pixelText(ctx, sol, w - textWidth(sol) - 4, h - 10, '#fff1d6');
  }

  // Zhurong (China, 2021): a blue rover with four butterfly-wing solar panels and a tall mast, facing right.
  function drawZhurong(ctx, x, y, s, t, moving, dust = 0) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (moving && !REDUCED_MOTION ? Math.round(Math.sin(t * 6 + k * 2) * 0.5) : 0);
    for (const [k, wx] of [[0, -7], [1, -1], [2, 5]]) { put(wx, -3 + bob(k), 3, 3, '#2a2a30'); put(wx + 1, -2 + bob(k), 1, 1, '#8a8f9a'); }
    put(-6, -5, 13, 1, '#8a8f9a');
    put(-5, -8, 10, 3, '#d6dae2'); put(-5, -6, 10, 1, '#b8bfcc');            // the body
    const cell = dust > 0.5 ? '#8a7a6a' : '#2f4fae', edge = dust > 0.5 ? '#a08a72' : '#5d7bd6';
    put(-12, -10, 6, 1, cell); put(-13, -11, 3, 1, edge);                     // two wings back, two forward,
    put(6, -10, 6, 1, cell); put(10, -11, 3, 1, edge);                        // spread like a butterfly's
    put(-5, -9, 4, 1, cell); put(1, -9, 4, 1, cell);
    put(4, -17, 1, 8, '#8a8f9a'); put(2, -19, 5, 2, '#eef2f8'); put(5, -18, 1, 1, '#151a2c');   // the mast and cameras
  }

  function drawZhurongScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // Utopia Planitia: a wide, flat plain, low far ridges
      const top = horizon - 2 - Math.round(2 * hash(`up${x >> 4}`) + Math.sin(x / 20));
      ctx.fillStyle = '#9a5634'; ctx.fillRect(x, top, 1, horizon - top);
    }
    marsGround(ctx, w, h, horizon, 'utopia');
    const ground = h - 30, lx = Math.round(w * 0.22), c = REDUCED_MOTION ? 16 : t % 26;
    // the Tianwen-1 lander with its ramp
    ctx.fillStyle = '#c4beb3'; ctx.fillRect(lx - 14, ground - 8, 28, 6);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(lx - 10, ground - 11, 20, 3);
    ctx.fillStyle = '#8a8f9a'; ctx.fillRect(lx - 14, ground - 2, 2, 2); ctx.fillRect(lx + 12, ground - 2, 2, 2); ctx.fillRect(lx + 14, ground - 4, 10, 1);
    // the little camera Zhurong set down on the ground, then drove away from, to photograph itself with the lander
    const camX = Math.round(w * 0.48);
    if (c > 8) { ctx.fillStyle = '#eef2f8'; ctx.fillRect(camX, ground - 3, 2, 2); ctx.fillStyle = '#151a2c'; ctx.fillRect(camX + 1, ground - 3, 1, 1); }
    const x = c < 8 ? lx + 30 + (camX - lx - 18) * (c / 8) : c < 10 ? camX + 12 : c < 18 ? camX + 12 + (w * 0.3) * ((c - 10) / 8) : camX + 12 + w * 0.3;
    for (let tx = lx + 30; tx < x - 10; tx += 2) { ctx.fillStyle = '#9a4f2c'; ctx.fillRect(tx, ground - 1, 1, 1); }
    drawZhurong(ctx, x, ground, 2, t, c < 8 || (c >= 10 && c < 18), c >= 18 ? Math.min(1, (c - 18) / 6) : 0);
    if (c > 10 && c < 12 && !REDUCED_MOTION) {   // the selfie: a flash at the camera
      ctx.fillStyle = '#fff1b0'; ctx.fillRect(camX - 1, ground - 5, 4, 1); ctx.fillRect(camX + 1, ground - 7, 1, 5);
    }
    pixelText(ctx, 'UTOPIA PLANITIA', 4, h - 10, '#fff1d6');
    if (c >= 18) pixelText(ctx, 'ASLEEP SINCE 2022', w - textWidth('ASLEEP SINCE 2022') - 4, h - 10, '#fff1d6');
  }

  // The Mars sky and plain, shared by every Mars scene (these rovers and the Martian farm, 47d-martian.js).
  function marsSky(ctx, w, horizon) {   // butterscotch, paler near the ground
    for (let y = 0; y < horizon; y++) {
      const f = y / horizon;
      ctx.fillStyle = f < 0.35 ? '#c99a70' : f < 0.7 ? '#d8ac80' : '#e6c29a';
      ctx.fillRect(0, y, w, 1);
    }
  }
  // The rusty plain and its rocks; `seed` places the rocks, `beforeRocks` draws anything that belongs behind them.
  function marsGround(ctx, w, h, horizon, seed, rocks = 110, beforeRocks = null) {
    ctx.fillStyle = '#b5623a';
    ctx.fillRect(0, horizon, w, h - horizon);
    if (beforeRocks) beforeRocks();
    for (let k = 0; k < rocks; k++) {
      ctx.fillStyle = k % 3 ? '#9a4f2c' : '#7d3b20';
      ctx.fillRect(Math.floor(hash(`${seed}r${k}`) * w), horizon + 2 + Math.floor(hash(`${seed}s${k}`) * (h - horizon - 2)), k % 5 ? 1 : 2, 1);
    }
  }
  // Where the rover is in its loop: driving in, stopped at a rock, driving out. Returns { x, phase, f }.
  function roverRoute(w, t, cycle, stopAt, stopFor) {
    const c = REDUCED_MOTION ? cycle * 0.5 : t % cycle, drive = cycle - stopFor;
    const before = stopAt * drive, x0 = -30, x1 = w + 30, xs = x0 + (x1 - x0) * stopAt;
    if (c < before) return { x: x0 + (xs - x0) * (c / before), phase: 'drive', f: c / before };
    if (c < before + stopFor) return { x: xs, phase: 'stop', f: (c - before) / stopFor };
    return { x: xs + (x1 - xs) * ((c - before - stopFor) / (drive - before)), phase: 'drive', f: 0 };
  }

  function drawCuriosityScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // Mount Sharp (Aeolis Mons): layered rock rising in the middle of Gale Crater
      const peak = Math.max(0, 1 - Math.abs(x - w * 0.62) / (w * 0.42));
      const top = horizon - Math.round(peak ** 1.4 * h * 0.36) - Math.round(2 * hash(`ms${x >> 2}`));
      for (let y = top; y < horizon; y++) {
        const band = Math.floor((y - top + (x >> 4)) / 4) % 3;
        ctx.fillStyle = ['#a8643e', '#c27c52', '#94532f'][band];
        ctx.fillRect(x, y, 1, 1);
      }
      const rim = horizon - 2 - Math.round(2 * hash(`gr${x >> 3}`));   // the crater rim, far behind
      if (peak === 0) { ctx.fillStyle = '#9a5634'; ctx.fillRect(x, rim, 1, horizon - rim); }
    }
    marsGround(ctx, w, h, horizon, 'gale');
    const ground = h - 30, at = roverRoute(w, t, 26, 0.48, 7);
    ctx.fillStyle = '#9a4f2c';   // wheel tracks behind the rover
    for (let x = -30; x < at.x - 12; x += 2) ctx.fillRect(x, ground - 1, 1, 1);
    const rock = Math.round(w * 0.48 + 30 * 0.48);   // the rock it stops at
    ctx.fillStyle = '#7d3b20'; ctx.fillRect(rock - 12, ground - 3, 9, 3);
    ctx.fillStyle = '#9a5634'; ctx.fillRect(rock - 11, ground - 4, 6, 1);
    const drilling = at.phase === 'stop' && at.f > 0.2 && at.f < 0.8;
    drawRover(ctx, at.x - 30, ground, 2, t, {
      moving: at.phase === 'drive', drill: at.phase === 'stop' ? Math.min(1, Math.sin(at.f * Math.PI) * 1.6) : 0,
      look: at.phase === 'stop' ? Math.sin(at.f * Math.PI * 2) : 0,
    });
    if (drilling && !REDUCED_MOTION) {   // a puff of grey rock powder at the drill
      ctx.fillStyle = '#d9c8b4';
      for (let k = 0; k < 6; k++) ctx.fillRect(rock - 8 + Math.round(Math.sin(t * 9 + k) * 4), ground - 4 - Math.round(hash(`dp${k}${Math.floor(t * 4)}`) * 5), 1, 1);
    }
    pixelText(ctx, 'GALE CRATER', 4, h - 10, '#fff1d6');
    pixelText(ctx, 'MOUNT SHARP', Math.round(w * 0.62) - 22, 4, '#5a2a14');
  }

  function drawPerseveranceScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.55);
    marsSky(ctx, w, horizon);
    for (let x = 0; x < w; x++) {   // Jezero's crater rim far off, and the old river delta: a layered fan on the left
      const rim = horizon - 3 - Math.round(3 * hash(`jr${x >> 3}`) + 2 * Math.sin(x / 13));
      ctx.fillStyle = '#9a5634'; ctx.fillRect(x, rim, 1, horizon - rim);
      const fan = Math.max(0, 1 - x / (w * 0.45));
      const top = horizon - Math.round(fan * h * 0.16);
      for (let y = top; y < horizon; y++) { ctx.fillStyle = (y - top) % 3 ? '#c8935f' : '#a87048'; ctx.fillRect(x, y, 1, 1); }
    }
    marsGround(ctx, w, h, horizon, 'jezero');
    const ground = h - 30, at = roverRoute(w, t, 30, 0.35, 6);
    const tubes = Math.min(10, 1 + Math.floor((REDUCED_MOTION ? 0 : t) / 30));   // the sample depot: ten tubes, like Three Forks
    for (let k = 0; k < tubes; k++) {
      const tx = Math.round(w * 0.35 + 30 * 0.35) - 34 - k * 4;
      ctx.fillStyle = '#f4f0e6'; ctx.fillRect(tx, ground - 2, 2, 1);
      ctx.fillStyle = '#c4beb3'; ctx.fillRect(tx + 2, ground - 2, 1, 1);
    }
    drawRover(ctx, at.x - 30, ground, 2, t, { moving: at.phase === 'drive', drill: at.phase === 'stop' ? Math.sin(at.f * Math.PI) : 0, look: at.phase === 'stop' ? -Math.sin(at.f * Math.PI) : 0 });
    // Ingenuity: rests, spins up, rises, flies across, lands; its shadow follows on the ground
    const c = REDUCED_MOTION ? 0 : t % 18, hx0 = Math.round(w * 0.72), hx1 = Math.round(w * 0.86);
    const lift = c < 4 ? 0 : c < 6 ? (c - 4) / 2 : c < 12 ? 1 : c < 14 ? 1 - (c - 12) / 2 : 0;   // up, across and back, down
    const px = Math.round(c < 6 || c >= 12 ? hx0 : c < 9 ? hx0 + (hx1 - hx0) * (c - 6) / 3 : hx1 + (hx0 - hx1) * (c - 9) / 3);
    const hy = ground - 4 - Math.round(lift * 34);
    ctx.fillStyle = 'rgba(60, 25, 10, 0.5)'; ctx.fillRect(px - 2, ground - 1, 5, 1);   // shadow
    ctx.fillStyle = '#6f7d96'; ctx.fillRect(px - 1, hy, 3, 2);                        // body
    ctx.fillStyle = '#d6dae2'; ctx.fillRect(px, hy - 2, 1, 2);                        // mast
    const spin = c >= 3.5 && c < 14.5 && !REDUCED_MOTION;
    ctx.fillStyle = '#e6ecff';                                                         // two rotors, blurring when they spin
    if (spin) { ctx.fillRect(px - 4 + (Math.floor(t * 20) % 2), hy - 3, 8, 1); ctx.fillRect(px - 3 - (Math.floor(t * 20) % 2), hy - 2, 7, 1); }
    else { ctx.fillRect(px - 3, hy - 3, 7, 1); }
    ctx.fillStyle = '#8a8f9a'; ctx.fillRect(px - 2, hy + 2, 1, 2); ctx.fillRect(px + 2, hy + 2, 1, 2);   // legs
    pixelText(ctx, 'JEZERO CRATER', 4, h - 10, '#fff1d6');
    pixelText(ctx, 'RIVER DELTA', 4, 4, '#5a2a14');
    const flight = `FLIGHT ${1 + (Math.floor((REDUCED_MOTION ? 0 : t) / 18) % 72)}`;
    pixelText(ctx, flight, w - textWidth(flight) - 4, h - 10, '#fff1d6');
  }

  const ROVERS = {
    curiosity: {
      title: 'CURIOSITY', big: '★ CURIOSITY IN GALE CRATER ★', draw: drawCuriosityScene, hash: 'curiosity',
      intro: 'NASA\'s car-sized rover has been climbing Mount Sharp, a 5-kilometre mountain of layered rock in the middle of Gale Crater, since 2012. Watch it drive, stop at a rock, drill and look around.',
      facts: [
        'Landed on 6 August 2012, lowered on cables by a rocket-powered "sky crane".',
        'It found that Gale Crater once held a lake, with the chemistry microbes could have lived on.',
        'Its holey wheels leave a pattern in the sand: Morse code for JPL, the lab that built it.',
        'A nuclear power unit at the back (the box with fins) keeps it running day and night.',
        'Its ChemCam laser zaps rocks from up to 7 metres away to read what they are made of.',
      ],
      link: 'https://science.nasa.gov/mission/msl-curiosity/',
    },
    sojourner: {
      title: 'SOJOURNER', big: '★ SOJOURNER IN ARES VALLIS ★', draw: drawSojournerScene, hash: 'sojourner',
      intro: 'The first rover on another planet. Mars Pathfinder bounced down on airbags on 4 July 1997, opened like a flower, and Sojourner, about the size of a microwave oven, rolled down a ramp to study the rocks around it. Watch it drive to the rock Yogi and measure it.',
      facts: [
        'Pathfinder landed on 4 July 1997 in Ares Vallis, an ancient flood channel, cushioned by giant airbags that bounced about 15 times.',
        'Sojourner weighed 10.6 kg and drove at about 1 cm a second; it never went more than about 12 metres from its lander.',
        'It was planned for 7 sols and worked for 83; the lander for nearly three months.',
        'Its instrument, the APXS, read what rocks are made of; the team named the rocks after cartoon characters, like Yogi and Barnacle Bill.',
        'It is named after Sojourner Truth, the American abolitionist, picked in a schools essay contest.',
      ],
      link: 'https://science.nasa.gov/mission/mars-pathfinder/',
    },
    spirit: {
      title: 'SPIRIT', big: '★ SPIRIT IN GUSEV CRATER ★', draw: drawSpiritScene, hash: 'spirit',
      intro: 'One of NASA\'s twin Mars Exploration Rovers. Planned for 90 sols, Spirit worked for more than six years, climbing the Columbia Hills. Watch it drive backwards, dragging its stuck front wheel, while a dust devil wanders past.',
      facts: [
        'Landed on 4 January 2004 in Gusev Crater, bouncing in on airbags like Pathfinder.',
        'It climbed Husband Hill, reaching the summit in August 2005 after more than a year of driving.',
        'From 2006 its right front wheel stopped turning, so it drove backwards, dragging it; in 2007 the dragged wheel scraped up almost pure silica, a sign of ancient hot springs.',
        'Gusts of wind sometimes swept the dust off its solar panels, giving it new power; it also filmed dust devils.',
        'It got stuck in soft sand at a place called Troy in 2009, kept working as a fixed station, and last called home in March 2010.',
      ],
      link: 'https://science.nasa.gov/mission/mars-exploration-rovers-spirit-and-opportunity/',
    },
    opportunity: {
      title: 'OPPORTUNITY', big: '★ OPPORTUNITY ON MERIDIANI PLANUM ★', draw: drawOpportunityScene, hash: 'opportunity',
      intro: 'Spirit\'s twin, on the other side of Mars. Planned for 90 sols, "Oppy" drove for more than 14 years and over a marathon\'s distance. Watch a gust of wind sweep the dust off its solar panels.',
      facts: [
        'Landed on 25 January 2004, three weeks after Spirit, rolling into a small crater: an "interplanetary hole in one".',
        'It found "blueberries", little balls of the mineral hematite that formed in water, proof that Meridiani was once wet.',
        'In 2015 it became the first vehicle to drive a marathon\'s distance on another world; it covered 45.16 km in all.',
        'A planet-wide dust storm in June 2018 blocked its sunlight; NASA tried more than a thousand times to wake it before ending the mission in February 2019.',
        'It worked for 5,111 sols, more than 55 times the 90 it was built for.',
      ],
      link: 'https://science.nasa.gov/mission/mars-exploration-rovers-spirit-and-opportunity/',
    },
    zhurong: {
      title: 'ZHURONG', big: '★ ZHURONG IN UTOPIA PLANITIA ★', draw: drawZhurongScene, hash: 'zhurong',
      intro: 'China\'s first Mars rover, from the Tianwen-1 mission. Watch it roll off its lander, set a small camera on the ground, drive away and take a picture of itself with the lander, then settle in for a long sleep.',
      facts: [
        'Landed on 14 May 2021 in Utopia Planitia, a huge plain in Mars\'s northern lowlands, making China the second country to drive a rover on Mars.',
        'It is named after Zhurong, a god of fire in Chinese mythology; in Chinese, Mars is called the "fire star".',
        'It drove about 1.9 km and studied the ground with radar, finding layers that may be the shores of an ancient ocean.',
        'It went to sleep for the Martian winter in May 2022; dust on its solar panels is thought to have kept it from waking.',
        'NASA\'s Mars Reconnaissance Orbiter photographed it from orbit, beside its lander (the photo in the Galleria).',
      ],
      link: 'https://images.nasa.gov/details/PIA24914', linkLabel: "NASA's photo of Zhurong from Mars orbit",
    },
    perseverance: {
      title: 'PERSEVERANCE', big: '★ PERSEVERANCE IN JEZERO CRATER ★', draw: drawPerseveranceScene, hash: 'perseverance',
      intro: 'NASA\'s newest rover explores Jezero Crater, an old lake with a river delta on its rim, sealing rock samples in tubes for a future trip to Earth. Its little helicopter, Ingenuity, flies nearby.',
      facts: [
        'Landed on 18 February 2021, beside the delta of a river that flowed into Jezero about 3.5 billion years ago.',
        'It left ten sample tubes on the ground at a depot called Three Forks, a backup for the trip home.',
        'Ingenuity was the first aircraft to fly on another planet: 72 flights from April 2021 to January 2024, five were planned.',
        'Mars\'s air is about 1% as thick as Earth\'s, so Ingenuity\'s rotors spun at about 2,500 turns a minute.',
        'Its microphones recorded the first sounds from the surface of Mars.',
      ],
      link: 'https://science.nasa.gov/mission/mars-2020-perseverance/',
    },
  };

  function showRover(id, updateHash = true) {
    const r = ROVERS[id];
    selected = null;
    ++selectToken;
    title.textContent = r.title;
    info.innerHTML = `
      <p class="big">${esc(r.big)}</p>
      <p>${esc(r.intro)}</p>
      <h3 class="facts-title">THE REAL ROVER</h3>
      <ul class="facts">${r.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(r.linkLabel || `NASA: the ${r.title.toLowerCase()} mission`)} ↗</a>${r.moon ? '' : ` ·
         <a href="#mars-rovers">where the rovers are on Mars and in the Solar System</a>`}</p>
      <p class="note">The drawing is pixel art, sped up; the scenery follows ${r.moon ? 'photos from the mission' : "NASA's photos"} · you found an easter egg!</p>`;
    setScene({ custom: seconds => {
      sctx.imageSmoothingEnabled = false;
      r.draw(sctx, SW, SH, REDUCED_MOTION ? 0 : seconds);
    } });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash(`#${r.hash}`);
  }

  // ---------------------------------------------------------------- easter egg: the Hubble Space Telescope
  // Like the ISS, Hubble is an Earth-orbit exception (45-spaceflight.js): "hubble", "hst" or "hubble (space)
  // telescope" opens a pixel Earth with Hubble circling it on its real orbit, about 520 km up and tilted 28.5 degrees
  // to the equator, sped up; its sprite (CRAFT_ART.hubble) shows in the corner. The Galleria card uses NASA's photo
  // from the 2002 servicing mission.
  const HUBBLE_QUERY = /^(the )?(hubble( space)?( telescope)?|hst)$/i;
  const HUBBLE_ALT_KM = 520, HUBBLE_ORBIT_S = 95 * 60 / 460;   // a 95-minute orbit, sped up like the ISS's

  function drawHubble(seconds) {
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 90; k++) {   // the deep sky Hubble looks into: faint stars and a few smudges of galaxies
      sctx.fillStyle = k % 9 === 0 ? '#8a6aa8' : k % 5 === 0 ? '#4a5590' : '#1e2550';
      sctx.fillRect(Math.floor(hash('hb' + k) * SW), Math.floor(hash('hy' + k) * SH), k % 9 === 0 ? 2 : 1, 1);
    }
    const t = REDUCED_MOTION ? 0 : seconds, cx = CX, cy = Math.round(SH / 2);
    const R = EARTH_R_PX * (EARTH_KM + HUBBLE_ALT_KM) / EARTH_KM;
    const tilt = 0.5, turn = 0.25;   // seen from a little above, the orbit's plane tipped 28.5 degrees
    const at = th => {
      const x = R * Math.cos(th), y = R * tilt * Math.sin(th);
      return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn), Math.sin(th) < 0];
    };
    const orbit = behind => {
      sctx.fillStyle = '#4a3a78';
      for (let k = 0; k < 120; k += 2) {
        const [x, y, back] = at((k / 120) * 2 * Math.PI);
        if (back === behind && (!back || Math.hypot(x - cx, y - cy) > EARTH_R_PX + 0.5)) sctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    };
    const [hx, hy, behind] = at((t / HUBBLE_ORBIT_S) * 2 * Math.PI);
    const hidden = behind && Math.hypot(hx - cx, hy - cy) <= EARTH_R_PX + 1;
    const scope = (x, y) => {   // a tiny Hubble on its orbit: the silver tube between two blue wings
      sctx.fillStyle = '#2f4fae'; sctx.fillRect(Math.round(x) - 4, Math.round(y) - 1, 2, 3); sctx.fillRect(Math.round(x) + 3, Math.round(y) - 1, 2, 3);
      sctx.fillStyle = '#d6dae2'; sctx.fillRect(Math.round(x) - 2, Math.round(y), 5, 2);
      sctx.fillStyle = '#151a2c'; sctx.fillRect(Math.round(x) + 2, Math.round(y), 1, 2);
    };
    orbit(true);
    if (behind && !hidden) scope(hx, hy);
    solarPlanet(sctx, cx, cy, { art: 'earth', size: EARTH_R_PX, seed: 'hst', noMoon: true }, -0.9, -0.3, t * 0.4);
    orbit(false);
    if (!behind) scope(hx, hy);
    if (!hidden) pixelText(sctx, 'HUBBLE', Math.round(hx) + 7, Math.round(hy) - 8, '#ffd34d');
    drawCraftInset([{ name: 'Hubble', key: 'hubble', label: 'HUBBLE' }], 'Hubble', seconds);
    pixelText(sctx, 'ORBIT 95 MIN', 4, SH - 9, '#5a6a8a');
  }

  function showHubble(updateHash = true) {
    selected = null;
    ++selectToken;
    title.textContent = 'HUBBLE SPACE TELESCOPE';
    info.innerHTML = `
      <p class="big">★ THE EYE ABOVE THE AIR ★</p>
      <p>NASA and ESA's Hubble Space Telescope, on its orbit about ${HUBBLE_ALT_KM} km above the ground, above the
         blurring air. The animation is sped up about 460 times.</p>
      <ul class="facts">
        <li>Launched on <b>24 April 1990</b> aboard Space Shuttle Discovery.</li>
        <li>Its 2.4-metre mirror was made slightly the wrong shape; astronauts fitted corrective optics in <b>1993</b>.
          Five shuttle servicing missions kept it going, the last in <b>2009</b>.</li>
        <li>Circles Earth about every <b>95 minutes</b>, at about 7.5 km per second.</li>
        <li>Its observations helped show that the universe's expansion is <b>speeding up</b>, and pinned down its age:
          about <b>13.8 billion years</b>.</li>
        <li>It sees visible and ultraviolet light; Webb, its successor, sees infrared.</li>
      </ul>
      <p>${['https://science.nasa.gov/mission/hubble/|NASA: the Hubble mission',
            'https://hubblesite.org/|HubbleSite: Hubble\'s pictures']
        .map(s => s.split('|')).map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join(' · ')}</p>
      <p class="note">Sources: NASA's Hubble facts · the orbit shown is illustrative, not the live position · you found an
        easter egg!</p>`;
    setScene({ custom: drawHubble });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#hubble');
  }

  // ---------------------------------------------------------------- Tau Ceti, and a nod to Project Hail Mary
  // Tau Ceti is outside Kepler's field, so it isn't on the map, but "tau ceti" opens it: a Sun-like star 11.9 light-
  // years away with four planet candidates (Feng et al. 2017, radial velocities; not confirmed, so drawn dashed). In
  // Andy Weir's 2021 novel and its 2026 film, the ship Hail Mary travels here. Until it is found, it is a glowing dot
  // beside the third candidate, like the spacecraft hidden as flashing lights; "hail mary" reveals it (an easter egg).
  // The story's planet, Adrian, is fiction; the candidates are real.
  const TAUCETI_QUERY = /^(the )?(tau ceti|tau cet|52 ceti|hd 10700)( system)?$/i;
  const HAILMARY_QUERY = /^(the )?((project )?hail mary|astrophage)$/i;
  const TAU_CETI = [   // name, period (days), semi-major axis (AU), minimum mass (Earths): Feng et al. 2017
    ['G', 20.0, 0.133, 1.75], ['H', 49.4, 0.243, 1.83], ['E', 162.9, 0.538, 3.93], ['F', 636.1, 1.334, 3.93],
  ];

  function drawTauCeti(seconds) {
    const t = REDUCED_MOTION ? 0 : seconds, cx = CX, cy = Math.round((SH - 10) / 2), found = Boolean(progress.eggs.hailmary);
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 80; k++) {
      sctx.fillStyle = k % 6 === 0 ? '#4a5590' : '#1e2550';
      sctx.fillRect(Math.floor(hash('tc' + k) * SW), Math.floor(hash('ty' + k) * SH), 1, 1);
    }
    for (let r = 1; r <= 12; r++) {   // a faint debris disk, much dustier than our Kuiper Belt
      const a = 108 + r * 2;
      for (let k = 0; k < 40; k++) {
        const th = hash(`dd${r}${k}`) * 2 * Math.PI;
        sctx.fillStyle = '#2a2a48';
        sctx.fillRect(Math.round(cx + a * Math.cos(th)), Math.round(cy + a * 0.4 * Math.sin(th)), 1, 1);
      }
    }
    const scale = 88 / 1.334;   // F's orbit fills the view
    let shipAt = null;
    TAU_CETI.forEach(([name, period, sma], k) => {
      const a = sma * scale, b = a * 0.4;
      sctx.fillStyle = '#3a4888';
      for (let s = 0; s < 120; s += 4) {   // dashed: candidates, not confirmed planets
        const th = (s / 120) * 2 * Math.PI;
        sctx.fillRect(Math.round(cx + a * Math.cos(th)), Math.round(cy + b * Math.sin(th)), 1, 1);
      }
      const th = (t / (period / 20)) + k * 1.9;   // faster for the inner ones, as in life
      const px = cx + a * Math.cos(th), py = cy + b * Math.sin(th);
      solarPlanet(sctx, px, py, { art: k === 2 ? 'earth' : k === 3 ? 'neptune' : 'mercury', size: k > 1 ? 2 : 1, noMoon: true },
                  -Math.cos(th), -Math.sin(th), t);
      pixelText(sctx, name, Math.round(px) + 4, Math.round(py) - 7, '#7f8fc0');
      if (name === 'E') shipAt = [px + 5, py + 3];
    });
    for (let r = 6; r >= 1; r--) {   // Tau Ceti: a little smaller, cooler and more golden than the Sun
      sctx.fillStyle = r > 4 ? '#5a4520' : r > 2 ? '#e8b64a' : '#fff1c0';
      sctx.beginPath(); sctx.arc(cx, cy, r, 0, 2 * Math.PI); sctx.fill();
    }
    const [sx, sy] = shipAt;
    if (found) {   // the Hail Mary: a long ship, its Astrophage engines glowing infrared-red at the back
      sctx.fillStyle = '#ff6a3a'; sctx.fillRect(Math.round(sx) - 5, Math.round(sy), 2, 1);
      sctx.fillStyle = '#d6dae2'; sctx.fillRect(Math.round(sx) - 3, Math.round(sy), 8, 1);
      sctx.fillStyle = '#9aa6b8'; sctx.fillRect(Math.round(sx) + 1, Math.round(sy) - 1, 1, 3);
      pixelText(sctx, 'HAIL MARY', Math.round(sx) + 8, Math.round(sy) - 2, '#ffd34d');
    } else {   // still a mystery: a glint that pulses
      const on = REDUCED_MOTION || Math.sin(t * 4) > -0.2;
      sctx.fillStyle = on ? '#fff1b0' : '#6a5a3a';
      sctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
      if (on && Math.sin(t * 4) > 0.6) { sctx.fillRect(Math.round(sx) - 1, Math.round(sy), 3, 1); sctx.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 3); }
    }
    pixelText(sctx, 'TAU CETI  11.9 LY', 4, SH - 9, '#5a6a8a');
    pixelText(sctx, 'CANDIDATES', SW - textWidth('CANDIDATES') - 4, SH - 9, '#5a6a8a');
  }

  function showTauCeti(updateHash = true) {
    selected = null;
    ++selectToken;
    const found = Boolean(progress.eggs.hailmary);
    title.textContent = 'TAU CETI';
    info.innerHTML = `
      <p class="big">★ ${found ? 'THE HAIL MARY AT TAU CETI' : 'A STAR NEXT DOOR'} ★</p>
      <p>Tau Ceti, a Sun-like star 11.9 light-years away in the constellation Cetus, is far outside Kepler's field, but
         one of our nearest neighbours. Four planets may circle it, found in 2017 from the star's tiny wobble; none is
         confirmed yet, so their orbits are dashed. ${found ? '' : 'Something small glints near the third one.'}</p>
      <ul class="facts">
        <li>A little smaller and cooler than the Sun, and older: about 0.8 solar masses.</li>
        <li>The candidates (minimum masses): g 1.75 and h 1.83 Earths, close in; e and f about 3.9 Earths, near the inner
          and outer edges of the habitable zone.</li>
        <li>It is wrapped in a dust disk about ten times as massive as our Kuiper Belt, so comets and asteroids may
          strike its planets far more often than ours.</li>
        ${found ? `<li>In Andy Weir's 2021 novel <i>Project Hail Mary</i> (filmed in 2026), the ship Hail Mary travels here
          to learn why Tau Ceti is the one nearby star not dimming. The story's planet, Adrian, is fiction; the drawing
          puts the ship by candidate e.</li>` : ''}
      </ul>
      <p><a href="https://exoplanetarchive.ipac.caltech.edu/overview/tau%20Cet" target="_blank" rel="noopener noreferrer">Tau Ceti in NASA's Exoplanet Archive ↗</a></p>
      <p class="note">Planet candidates from Feng et al. 2017; sizes and the ship are illustrative${found ? ' · you found an easter egg!' : ''}.</p>`;
    setScene({ custom: drawTauCeti });
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash('#tau-ceti');
  }

  // ---------------------------------------------------------------- easter eggs: the rovers on the Moon
  // Searching "lunokhod" opens Lunokhod 1 (USSR, 1970), the first rover on another world, rolling down the ramps of its
  // Luna 17 lander on Mare Imbrium under a half-lit Earth, and closing its solar lid for the two-week lunar night.
  // "yutu 2" opens Yutu-2 (China, 2019), the first rover on the Moon's far side, beside the Chang'e 4 lander in Von
  // Karman crater, where Earth never rises and the Queqiao relay satellite carries every word home. They share the
  // rover machinery of 47e-rovers.js (ROVER_QUERY sends them here, showRover shows them).

  // No air on the Moon: a black sky, a sharp horizon, grey dust with small craters lit from one side.
  function moonGround(ctx, w, h, horizon, seed) {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, horizon, w, h - horizon);
    ctx.fillStyle = '#7d7d7d';
    for (let y = horizon + 3; y < h; y += 7) ctx.fillRect(0, y, w, 1);   // faint bands of dust, closer together far away
    for (let k = 0; k < 14; k++) {   // craters: a shadowed far rim, a bright near rim
      const cx = Math.floor(hash(`${seed}c${k}`) * w), cy = horizon + 5 + Math.floor(hash(`${seed}d${k}`) * (h - horizon - 30));
      const r = 2 + Math.floor(hash(`${seed}e${k}`) * 4) * (cy > horizon + 20 ? 2 : 1);
      ctx.fillStyle = '#6c6c6c'; ctx.fillRect(cx - r, cy, 2 * r, 1); ctx.fillRect(cx - r + 1, cy + 1, 2 * r - 2, 1);
      ctx.fillStyle = '#b4b4b4'; ctx.fillRect(cx - r + 1, cy + 2, 2 * r - 2, 1);
    }
    for (let k = 0; k < 70; k++) {   // pebbles
      ctx.fillStyle = k % 3 ? '#a2a2a2' : '#5e5e5e';
      ctx.fillRect(Math.floor(hash(`${seed}p${k}`) * w), horizon + 2 + Math.floor(hash(`${seed}q${k}`) * (h - horizon - 2)), k % 4 ? 1 : 2, 1);
    }
  }
  function moonStars(ctx, w, horizon, seed, bright) {
    for (let k = 0; k < (bright ? 60 : 18); k++) {
      ctx.fillStyle = k % 5 ? '#8a90a8' : '#e8ecff';
      ctx.fillRect(Math.floor(hash(`${seed}s${k}`) * w), Math.floor(hash(`${seed}t${k}`) * (horizon - 4)), 1, 1);
    }
  }
  // Night falls for about 14 Earth days at a time: dim the ground, then the sky and Earth are drawn on top.
  const moonNight = (ctx, w, h, a) => { if (a > 0) { ctx.fillStyle = `rgba(4, 6, 16, ${0.72 * a})`; ctx.fillRect(0, 0, w, h); } };
  // Where a scene is in its lunar day: 0..1 for night (0 day, 1 deepest night) through dusk and dawn.
  function lunarDark(c, dusk, night, dawn) {
    if (c < dusk) return 0;
    if (c < night) return (c - dusk) / (night - dusk);
    if (c < dawn) return 1;
    return Math.max(0, 1 - (c - dawn) / 2);
  }

  // The Earth as seen from the Moon, after NASA's photos (LRO's Earthrise of 2015, Apollo 16 and 17): NASA's Blue
  // Marble map (earthSurface, 40-home.js), its colours graded to the photos' deep navy oceans, bluish-white clouds and
  // muted tan land; a black night side with a crisp terminator (no air on the Moon to soften it); a faint blue edge
  // on the sunlit side. `phase`: the angle between the Sun and the viewer seen from the Earth (0 full, PI/2 half).
  const EARTH_FROM_MOON = {
    '#2a5fbf': '#1f2a6a', '#3f86d8': '#2c3f86', '#3d7a35': '#3a5034', '#6f9a48': '#5d6b3f', '#d1b07a': '#b39a6e',
    '#9a7a50': '#7d6a4c', '#8d877d': '#77736c', '#eef6ff': '#e6ecfa', '#f4f8ff': '#dfe4f7',
  };
  function drawEarthFromMoon(ctx, cx, cy, r, spin, phase) {
    const L = [-Math.sin(phase) * 0.96, -Math.sin(phase) * 0.28, Math.cos(phase)];   // the Sun: off to the left
    const R = r + 0.5;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const q = (dx * dx + dy * dy) / (R * R);
        if (q > 1) continue;
        const nz = Math.sqrt(1 - q), lit = (dx / R) * L[0] + (dy / R) * L[1] + nz * L[2];
        let col;
        if (lit < -0.04) col = '#030409';                                     // night: black, no lights at this size
        else {
          const base = EARTH_FROM_MOON[earthSurface(dx, dy, r, spin).toLowerCase()] || '#1f2a6a';
          const f = lit < 0.08 ? 0.45 : 0.8 + 0.3 * Math.min(1, lit * 1.5);  // a crisp terminator, brighter towards the Sun
          col = shade(base, f);
          if (q > 0.8 && lit > 0.25) col = shade('#5f6fbf', 0.9 + 0.2 * lit);   // the thin sunlit edge of the air
        }
        ctx.fillStyle = col;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  // Lunokhod 1, facing right, wheels on the ground at (x, y): a pressurised "bathtub" on eight wire-mesh wheels, a lid
  // with solar cells on its inside (open: 0 closed .. 1 swung up and back), a spike antenna and two TV eyes in front.
  function drawLunokhod(ctx, x, y, s, t, moving, open) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (moving && !REDUCED_MOTION ? Math.round(Math.sin(t * 6 + k * 1.7) * 0.5) : 0);
    for (const [k, wx] of [[0, -10], [1, -5], [2, 0], [3, 5]]) {   // four wheels this side, four behind
      put(wx, -3 + bob(k), 4, 3, '#3a3a40');
      put(wx + 1, -3 + bob(k), 2, 1, '#9aa0aa'); put(wx + 1, -1 + bob(k), 2, 1, '#9aa0aa'); put(wx + 1, -2 + bob(k), 1, 1, '#c8ccd4');
    }
    put(-11, -4, 21, 1, '#8a8f9a');                                       // the frame
    put(-10, -9, 19, 2, '#d8d2bc'); put(-9, -7, 17, 2, '#b0aa92'); put(-8, -5, 15, 1, '#8f8b78');   // the tub, wider at the top
    put(-10, -9, 19, 1, '#ece6d0');
    put(8, -8, 1, 1, '#151a2c'); put(8, -6, 1, 1, '#151a2c');              // the TV cameras
    put(6, -14, 1, 5, '#b8bfcc'); put(6, -15, 1, 1, '#eef2f8');           // the spike antenna
    put(-3, -11, 3, 2, '#c4c8d0'); put(-2, -12, 1, 1, '#eef2f8');          // the cone of the dish antenna
    const th = open * 1.95;                                                 // the lid, hinged at the back of the tub
    for (let k = 0; k < 17; k++) {   // a round panel seen edge-on: three pixels thick, cells on the sunny inside
      const dx = -10 + k * Math.cos(th), dy = -10 - k * Math.sin(th);
      const nx = -Math.sin(th), ny = -Math.cos(th);                         // across the lid, toward its outside
      put(dx, dy, 1, 1, open > 0.15 ? (k % 3 ? '#2f4fae' : '#5d7bd6') : '#c4beb3');
      if (k > 0 && k < 16) { put(dx + nx, dy + ny, 1, 1, open > 0.15 ? '#1e2f6e' : '#a8a490'); put(dx + 2 * nx, dy + 2 * ny, 1, 1, '#c4beb3'); }
    }
  }

  // Luna 17, the lander that carried it: round fuel tanks on four legs, with a ramp down each side.
  function drawLuna17(ctx, x, y, s = 2) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    put(-9, -8, 18, 3, '#8a8f9a'); put(-9, -8, 18, 1, '#b8bfcc');          // the deck the rover sat on
    for (const tx of [-8, -3, 2]) { put(tx, -5, 5, 4, '#c8ccd4'); put(tx, -5, 2, 1, '#eef2f8'); put(tx + 1, -2, 4, 1, '#8a8f9a'); }   // tanks
    for (const lx of [-10, 9]) put(lx, -5, 1, 5, '#7d8596');               // legs
    put(-12, 0, 3, 1, '#7d8596'); put(9, 0, 3, 1, '#7d8596');
    for (let k = 0; k < 8; k++) put(9 + k, -8 + k, 1, 1, '#b8bfcc');       // the ramp it rolled down
  }

  function drawLunokhodScene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.5);
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
    const c = REDUCED_MOTION ? 8 : t % 32, dark = REDUCED_MOTION ? 0 : lunarDark(c, 20, 23, 29);
    for (let x = 0; x < w; x++) {   // the low far rim of Mare Imbrium
      const top = horizon - 1 - Math.round(2.5 * hash(`imb${x >> 4}`) + Math.sin(x / 13));
      ctx.fillStyle = '#6e6e6e'; ctx.fillRect(x, top, 1, horizon - top);
    }
    moonGround(ctx, w, h, horizon, 'imbrium');
    const ground = h - 26, lx = Math.round(w * 0.2);
    drawLuna17(ctx, lx, ground);
    // down the ramp, a drive across the mare, a stop to look around, then the lid shuts for the night and opens at dawn
    const x0 = lx + 36, x1 = Math.round(w * 0.72);
    const x = c < 14 ? x0 + (x1 - x0) * (c / 14) : x1;
    for (let tx = x0 - 6; tx < x - 22; tx += 3) { ctx.fillStyle = '#6a6a6a'; ctx.fillRect(tx, ground - 1, 2, 1); }   // wheel tracks
    const open = c < 20 ? 1 : c < 22 ? 1 - (c - 20) / 2 : c < 28 ? 0 : Math.min(1, (c - 28) / 2);
    drawLunokhod(ctx, x, ground, 2, t, c < 14, REDUCED_MOTION ? 1 : open);
    moonNight(ctx, w, h, dark);
    moonStars(ctx, w, horizon, 'imb', dark > 0.5);
    // the Earth, high over the near side (it hangs in the same place in the Moon's sky), its phase the opposite of the
    // Moon's day: mostly dark while the Sun is up, nearly full through the lunar night, when its earthshine tints the
    // ground blue
    const phase = REDUCED_MOTION ? 1.3 : 1.35 - 1.1 * dark;   // radians between the Sun and us, seen from the Earth: half lit by day
    if (dark > 0.3) { ctx.fillStyle = `rgba(70, 95, 170, ${0.07 * dark})`; ctx.fillRect(0, horizon, w, h - horizon); }
    drawEarthFromMoon(ctx, Math.round(w * 0.8), Math.round(h * 0.16), 10, t * 0.3, phase);
    pixelText(ctx, 'MARE IMBRIUM', 4, h - 10, '#e8ecff');
    const day = `LUNAR DAY ${1 + (Math.floor((REDUCED_MOTION ? 0 : t) / 32) % 11)}`;
    pixelText(ctx, dark > 0.5 ? 'LUNAR NIGHT' : day, w - textWidth(dark > 0.5 ? 'LUNAR NIGHT' : day) - 4, h - 10, '#e8ecff');
    pixelText(ctx, 'LUNA 17', lx - 13, ground - 30, '#e8ecff');
  }

  // Yutu-2, facing right: a small gold box on six wheels, one solar wing out to the side, one hinged on top, and a mast
  // with its cameras. asleep 0..1 folds the top wing over the body and lowers the mast, as it does every lunar night.
  function drawYutu2(ctx, x, y, s, t, moving, asleep) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    const bob = k => (moving && !REDUCED_MOTION ? Math.round(Math.sin(t * 7 + k * 2) * 0.5) : 0);
    for (const [k, wx] of [[0, -7], [1, -2], [2, 3]]) { put(wx, -3 + bob(k), 3, 3, '#2a2a30'); put(wx + 1, -2 + bob(k), 1, 1, '#8a8f9a'); }
    put(-7, -4, 14, 1, '#8a8f9a');                                          // the rocker legs
    put(-6, -8, 12, 4, '#d9a441'); put(-6, -5, 12, 1, '#9c6b22'); put(-6, -8, 12, 1, '#f3d27a');   // the gold-foil body
    put(-13, -8, 7, 1, '#2f4fae'); put(-13, -9, 2, 1, '#5d7bd6');           // the wing out to the side
    const th = 1.1 * (1 - asleep);                                          // the top wing tilts up to the Sun by day
    for (let k = 0; k < 10; k++) put(-5 + k * Math.cos(th), -9 - k * Math.sin(th), 1, 1, k % 3 ? '#2f4fae' : '#5d7bd6');
    const mast = Math.round(7 * (1 - asleep));                              // the mast folds down at night
    put(4, -9 - mast, 1, mast, '#b8bfcc');
    put(2, -11 - mast, 5, 2, '#eef2f8'); put(5, -10 - mast, 1, 1, '#151a2c');
  }

  // The Chang'e 4 lander: a gold box on four legs with its two solar wings, and the ramp Yutu-2 drove down.
  function drawChange4(ctx, x, y, s = 2) {
    const put = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), w * s, h * s); };
    put(-7, -11, 14, 6, '#d9a441'); put(-7, -6, 14, 1, '#9c6b22'); put(-7, -11, 14, 1, '#f3d27a');
    put(-15, -10, 8, 2, '#2f4fae'); put(7, -10, 8, 2, '#2f4fae'); put(-15, -10, 8, 1, '#5d7bd6'); put(7, -10, 8, 1, '#5d7bd6');
    for (const lx of [-8, 7]) { put(lx, -5, 1, 5, '#b8bfcc'); put(lx - 1, 0, 3, 1, '#8a8f9a'); }
    put(-1, -14, 1, 3, '#b8bfcc'); put(-3, -15, 5, 1, '#eef2f8');           // its antenna
    for (let k = 0; k < 8; k++) put(8 + k, -5 + Math.round(k * 0.6), 2, 1, '#8a8f9a');   // the ramp
  }

  function drawYutu2Scene(ctx, w, h, t) {
    const horizon = Math.round(h * 0.48);
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
    const c = REDUCED_MOTION ? 8 : t % 30, dark = REDUCED_MOTION ? 0 : lunarDark(c, 18, 21, 27);
    for (let x = 0; x < w; x++) {   // the far wall of Von Karman crater
      const top = horizon - 3 - Math.round(4 * Math.max(0, Math.sin(x / 38 + 0.6)) + 1.5 * hash(`vk${x >> 3}`));
      ctx.fillStyle = '#6a6a6a'; ctx.fillRect(x, top, 1, horizon - top);
    }
    moonGround(ctx, w, h, horizon, 'karman');
    const ground = h - 26, lx = Math.round(w * 0.2);
    drawChange4(ctx, lx, ground);
    const x0 = lx + 40, x1 = Math.round(w * 0.74);
    const x = c < 12 ? x0 + (x1 - x0) * (c / 12) : x1;
    for (let tx = x0 - 4; tx < x - 14; tx += 2) { ctx.fillStyle = '#6a6a6a'; ctx.fillRect(tx, ground - 1, 1, 1); }
    const asleep = REDUCED_MOTION ? 0 : c < 17 ? 0 : c < 19 ? (c - 17) / 2 : c < 26 ? 1 : Math.max(0, 1 - (c - 26) / 2);
    drawYutu2(ctx, x, ground, 2, t, c < 12, asleep);
    moonNight(ctx, w, h, dark);
    moonStars(ctx, w, horizon, 'vk', true);   // no Earth in this sky, ever: the far side always faces away
    // Queqiao, the relay satellite circling beyond the Moon, drifts across and blinks when it passes words along
    const qx = Math.round(((REDUCED_MOTION ? 0.6 : (t % 40) / 40) * (w + 20)) - 10), qy = Math.round(h * 0.16);
    ctx.fillStyle = '#d6dae2'; ctx.fillRect(qx, qy, 2, 1);
    ctx.fillStyle = '#5d7bd6'; ctx.fillRect(qx - 2, qy, 2, 1); ctx.fillRect(qx + 2, qy, 2, 1);
    if (!REDUCED_MOTION && Math.floor(t * 2) % 3 === 0) { ctx.fillStyle = '#9fd8ff'; ctx.fillRect(qx, qy - 1, 1, 1); }
    pixelText(ctx, 'QUEQIAO', Math.min(w - textWidth('QUEQIAO') - 2, Math.max(2, qx - 12)), qy + 4, '#8a90a8');
    pixelText(ctx, 'VON KARMAN CRATER', 4, h - 10, '#e8ecff');
    pixelText(ctx, 'FAR SIDE', 4, 4, '#8a90a8');
    const label = dark > 0.5 ? 'ASLEEP: LUNAR NIGHT' : `LUNAR DAY ${1 + (Math.floor((REDUCED_MOTION ? 0 : t) / 30) % 99)}`;
    pixelText(ctx, label, w - textWidth(label) - 4, h - 10, '#e8ecff');
  }

  Object.assign(ROVERS, {
    lunokhod: {
      title: 'LUNOKHOD 1', big: '★ LUNOKHOD 1 ON MARE IMBRIUM ★', draw: drawLunokhodScene, hash: 'lunokhod', moon: true,
      intro: 'The first rover on another world, 27 years before Sojourner. The Soviet Luna 17 landed it on the Sea of Rains in November 1970; drivers on Earth steered it by television. Watch it roll off its lander, drive across the mare, and close its lid for the long lunar night.',
      facts: [
        'Luna 17 landed on 17 November 1970 on Mare Imbrium, the Sea of Rains, and Lunokhod 1 drove down one of its two ramps.',
        'A crew of five in the Soviet Union drove it from Earth, watching its TV pictures, which took several seconds to arrive.',
        'At night its lid closed over the body and a heater warmed by radioactive polonium kept it from freezing at about -150 °C; by day the lid opened, and solar cells on its inside charged the batteries.',
        'Planned for three lunar days, it worked for eleven, until September 1971, and drove about 10.5 km.',
        'In 2010 NASA\'s Lunar Reconnaissance Orbiter found it and its lander (the lander is in the Galleria photo), and scientists then bounced a laser off the reflector on its front.',
      ],
      link: 'https://images.nasa.gov/details/PIA12967', linkLabel: "NASA's photo of Luna 17 from lunar orbit",
    },
    yutu2: {
      title: 'YUTU-2', big: '★ YUTU-2 ON THE FAR SIDE ★', draw: drawYutu2Scene, hash: 'yutu-2', moon: true,
      intro: 'The first rover on the far side of the Moon, from China\'s Chang\'e 4 mission. Earth never rises over this side, so a relay satellite, Queqiao, passes its messages home. Watch it drive off from its lander, then fold up and sleep through the lunar night.',
      facts: [
        'Chang\'e 4 landed on 3 January 2019 in Von Karman crater, inside the South Pole-Aitken basin, the biggest and oldest known crater on the Moon.',
        'Its name means Jade Rabbit 2: in Chinese legend, a jade rabbit lives on the Moon with the goddess Chang\'e.',
        'Queqiao, "magpie bridge", circles a point beyond the Moon from where it sees both Yutu-2 and the Earth.',
        'Every lunar night, about 14 Earth days, it folds its mast and a solar wing and sleeps, waking when the Sun returns.',
        'It soon became the longest-working rover on the Moon, passing Lunokhod 1\'s record of eleven lunar days in 2019.',
      ],
      link: 'https://images.nasa.gov/details/01_m1303619844lr_closC5A1C', linkLabel: "NASA's photo of Chang'e 4 and Yutu-2 from lunar orbit",
    },
  });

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
    if (updateHash) setHash(focus && telescopeFocus(focus) ? `#${focus.toUpperCase()}` : '#Telescopes');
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

  // ---------------------------------------------------------------- easter eggs: launch sites through the window (HX-4)
  // Search a space programme ("NASA", "Roscosmos", "CNSA", "ESA", "ISRO", "JAXA", "SpaceX", or its launch site) and
  // look out of a window at its launch site: the building where rockets are put together, the pad with its rocket,
  // a vehicle driving back and forth with cargo or crew, and the craft the programme is known for drifting overhead.
  // docs/plans/HUMAN_EXPLORATION.md: colours come from the real hardware where the map is sure of them (SLS's orange
  // core stage, Falcon 9's black interstage, Sokol suits' blue trim, Orion's orange launch suits); otherwise plain
  // white and grey. No agency logo or flag is drawn. Every fact on the card is one the agency itself publishes.
  const LAUNCH_SITES = {
    nasa: {
      egg: 'site-nasa', hash: 'NASA', title: 'KENNEDY SPACE CENTER', who: 'NASA', place: 'Merritt Island, Florida, United States',
      query: /^(the )?(nasa|kennedy( space cent(er|re))?|ksc)$/i,
      sky: ['#2f6fc4', '#a7d0f2'], far: '#2d6aa8', sea: true, ground: '#6f8f4a', road: '#9a9a8a',
      building: { w: 22, h: 30, wall: '#e6e8ec', trim: '#5b6170', side: '#6b7180' }, rocket: 'sls', vehicle: 'crawler',
      pad: { kind: 'gantry', w: 6, colour: '#9aa0aa', platform: true },
      crew: { suit: '#ff8a2a', trim: '#2f4fae' }, craft: 'voyager', craftName: 'Voyager 1',
      window: 'NASA\'s Space Launch System on its pad, the Vehicle Assembly Building, the crawler-transporter heading back for the next rocket, and a crew in the orange launch suits NASA made for its Orion spacecraft.',
      facts: [
        'Apollo 11 left for the Moon from Launch Complex 39A here on 16 July 1969.',
        'Rockets are stacked standing up inside the Vehicle Assembly Building, about 160 metres tall.',
        'A crawler-transporter carries a stacked rocket to the pad at under 2 km/h, slower than walking.',
        'The Space Shuttles flew from here from 1981 to 2011.',
        'Voyager 1 and 2, overhead in the drawing, launched from Cape Canaveral next door in 1977.',
      ],
      partners: 'Runs the International Space Station with Russia, Europe, Japan and Canada; built the James Webb Space Telescope with ESA and the Canadian Space Agency.',
      link: 'https://www.nasa.gov/kennedy/', linkLabel: 'NASA\'s Kennedy Space Center',
    },
    russia: {
      egg: 'site-russia', hash: 'Roscosmos', title: 'BAIKONUR COSMODROME', who: 'the Soviet space programme, and Roscosmos today',
      place: 'the steppe of Kazakhstan', query: /^(the )?(roscosmos|baikonur( cosmodrome)?|soviet( union)?( space program(me)?)?|ussr|russia|russian space agency)$/i,
      sky: ['#4a7fc0', '#cfe0ee'], far: '#b9a77c', sea: false, ground: '#c2ad7a', road: '#8f8160',
      building: { w: 26, h: 18, wall: '#cfd3cf', trim: '#7d8596' }, rocket: 'soyuz', vehicle: 'train',
      pad: { kind: 'arms', colour: '#c8703c' },
      crew: { suit: '#eef2f8', trim: '#3a6fd0' }, craft: 'sputnik', craftName: 'Sputnik 1',
      window: 'A Soyuz rocket riding to the pad lying down on a train, another standing ready, and a crew in white Sokol suits with blue trim.',
      facts: [
        'Sputnik 1, the first satellite (4 October 1957), and Yuri Gagarin, the first person in space (12 April 1961), both left from one pad here, now called Gagarin\'s Start.',
        'Soyuz rockets travel to the pad lying down on a train, and are raised upright there.',
        'Crews wear Sokol suits for launch and landing: white, with blue trim.',
        'From the Space Shuttle\'s last flight in 2011 until 2020, Soyuz was the only way for any crew to reach the International Space Station.',
        'Baikonur is in Kazakhstan; Russia leases it.',
      ],
      partners: 'A partner in the International Space Station since its first module, Zarya, launched from here in 1998.',
      link: 'https://www.roscosmos.ru/', linkLabel: 'Roscosmos (in Russian)',
    },
    china: {
      egg: 'site-china', hash: 'CNSA', title: 'JIUQUAN', who: 'the China National Space Administration (CNSA) and China\'s crewed space programme',
      place: 'the Gobi desert, Inner Mongolia, China', query: /^(the )?(cnsa|cmsa|china national space administration|chinese space (agency|program(me)?)|china|jiuquan|wenchang)$/i,
      sky: ['#3f78c8', '#d6e6f2'], far: '#cdb98d', sea: false, ground: '#d7c393', road: '#9c8a64',
      building: { w: 18, h: 32, wall: '#e2e5ea', trim: '#8a92a3' }, rocket: 'lm2f', vehicle: 'bus',
      pad: { kind: 'gantry', w: 6, colour: '#3d7fd0' },
      crew: { suit: '#eef2f8', trim: '#454b5e' }, craft: 'yutu2', craftName: 'Yutu-2',
      window: 'A Long March 2F, the rocket that carries China\'s crews, the tall building where it is put together standing up, and a crew on their way to the pad.',
      facts: [
        'China\'s first satellite, Dong Fang Hong 1, launched from here on 24 April 1970 and played the song "The East Is Red" from orbit.',
        'Yang Liwei became China\'s first astronaut on Shenzhou 5, launched from here on 15 October 2003.',
        'Chang\'e 4 made the first landing on the far side of the Moon in January 2019; its rover Yutu-2 is overhead in the drawing.',
        'Chang\'e 6 brought back the first samples from the Moon\'s far side in June 2024.',
        'China\'s biggest rockets, such as Long March 5, launch from Wenchang, on Hainan island in the far south.',
      ],
      partners: 'Its crews live aboard China\'s own space station, Tiangong; Chang\'e 6 carried instruments from France, Italy, Sweden and Pakistan.',
      link: 'https://www.cnsa.gov.cn/english/', linkLabel: 'CNSA (in English)',
    },
    esa: {
      egg: 'site-esa', hash: 'ESA', title: 'KOUROU, FRENCH GUIANA', who: 'ESA, the European Space Agency',
      place: 'Europe\'s Spaceport, Kourou, French Guiana, on the coast of South America',
      query: /^(the )?(esa|european space agency|europe|kourou|europe'?s spaceport|guiana space cent(er|re))$/i,
      sky: ['#3a7ac2', '#bfe0ee'], far: '#2b7a4b', sea: true, ground: '#3f8a4e', road: '#8d9a84',
      building: { w: 20, h: 26, wall: '#e6e8ec', trim: '#7d8596' }, rocket: 'ariane6', vehicle: 'truck',
      pad: { kind: 'masts', colour: '#9aa0aa' },
      crew: null, craft: 'juice', craftName: 'JUICE',
      window: 'An Ariane 6 on its pad at the edge of the rainforest, and a truck carrying a satellite in its container to the assembly building.',
      facts: [
        'The spaceport is about 5 degrees north of the equator, where Earth\'s spin gives a rocket the biggest push.',
        'The James Webb Space Telescope left from here on an Ariane 5 on Christmas Day 2021.',
        'Rosetta (2004), which landed a probe on a comet, and JUICE (2023), on its way to Jupiter\'s moons, left from here too.',
        'Ariane 6 flew for the first time on 9 July 2024.',
        'Europe has no rocket for crews: ESA\'s astronauts fly with NASA and Russia.',
      ],
      partners: 'Built the James Webb Space Telescope with NASA and Canada, BepiColombo with Japan, and Europe\'s parts of the International Space Station.',
      link: 'https://www.esa.int/Enabling_Support/Space_Transportation/Europe_s_Spaceport', linkLabel: 'ESA: Europe\'s Spaceport',
    },
    india: {
      egg: 'site-india', hash: 'ISRO', title: 'SATISH DHAWAN SPACE CENTRE', who: 'ISRO, the Indian Space Research Organisation',
      place: 'Sriharikota, an island on India\'s east coast between Pulicat Lake and the Bay of Bengal',
      query: /^(the )?(isro|indian space research organi[sz]ation|india|sriharikota|satish dhawan( space cent(er|re))?)$/i,
      sky: ['#3d80c8', '#cde6f0'], far: '#2f7bb0', sea: true, ground: '#7da35a', road: '#a59c7e',
      building: { w: 18, h: 28, wall: '#e8e6e0', trim: '#7d8596' }, rocket: 'lvm3', vehicle: 'truck',
      pad: { kind: 'masts', colour: '#8a8f98', arms: '#e0812e' },
      crew: null, craft: 'vikram', craftName: 'Vikram, Chandrayaan-3\'s lander',
      window: 'An LVM3, India\'s heaviest rocket, by the sea, and a truck bringing a satellite to the pad.',
      facts: [
        'On 23 August 2023, Chandrayaan-3\'s lander Vikram set down near the Moon\'s south pole, the first craft to land in that region.',
        'India\'s Mars Orbiter Mission, Mangalyaan, reached Mars in September 2014, on the country\'s first try.',
        'In February 2017 one PSLV rocket put 104 satellites into orbit.',
        'Both Chandrayaan-3 and the Mars Orbiter Mission launched from here.',
        'ISRO is preparing Gaganyaan, India\'s programme to fly its own astronauts.',
      ],
      partners: 'Its PSLV rockets have launched satellites for many other countries; Chandrayaan-1 carried instruments from NASA and ESA, and found signs of water on the Moon.',
      link: 'https://www.isro.gov.in/', linkLabel: 'ISRO',
    },
    japan: {
      egg: 'site-japan', hash: 'JAXA', title: 'TANEGASHIMA SPACE CENTER', who: 'JAXA, the Japan Aerospace Exploration Agency',
      place: 'Tanegashima, an island in the far south of Japan', query: /^(the )?(jaxa|japan( aerospace exploration agency)?|tanegashima( space cent(er|re))?)$/i,
      sky: ['#3a7cc6', '#c7e2f2'], far: '#2a6fb2', sea: true, ground: '#5d9a52', road: '#9aa08a',
      building: { w: 18, h: 30, wall: '#eceef2', trim: '#7d8596' }, rocket: 'h3', vehicle: 'truck',
      pad: { kind: 'masts', colour: '#eef2f8', stripe: '#d0402f' },
      crew: null, craft: 'hayabusa2', craftName: 'Hayabusa2',
      window: 'An H3 rocket on its pad on the island\'s coast, and a truck carrying a satellite between the buildings.',
      facts: [
        'Hayabusa2 launched from here in 2014 and brought pieces of the asteroid Ryugu back to Earth in December 2020.',
        'Its forerunner Hayabusa brought back the first samples ever taken from an asteroid, Itokawa, in 2010.',
        'SLIM landed on the Moon in January 2024 within about 100 metres of its target, making Japan the fifth country to land there.',
        'JAXA\'s Kounotori cargo ships supplied the International Space Station from 2009 to 2020.',
        'H3, Japan\'s new main rocket, flies from here.',
      ],
      partners: 'Built Kibo, the largest single module of the International Space Station, and BepiColombo to Mercury with ESA; its astronauts fly to the station with NASA and Russia.',
      link: 'https://global.jaxa.jp/', linkLabel: 'JAXA',
    },
    spacex: {
      egg: 'site-spacex', hash: 'SpaceX', title: 'CAPE CANAVERAL AND STARBASE', who: 'SpaceX',
      place: 'Launch Complex 39A in Florida, and Starbase in Texas', query: /^(the )?(spacex|space x|starbase|falcon 9|falcon heavy)$/i,
      sky: ['#2f6fc4', '#a7d0f2'], far: '#2d6aa8', sea: true, ground: '#c9b98a', road: '#9a9a8a',
      building: { w: 24, h: 20, wall: '#eef2f8', trim: '#454b5e' }, rocket: 'falcon9', vehicle: 'tesla',
      pad: { kind: 'gantry', w: 5, colour: '#2a2a30' },
      crew: { suit: '#eef2f8', trim: '#151a2c' }, craft: 'dragon', craftName: 'Crew Dragon',
      window: 'A Falcon 9 with a Crew Dragon on top, and a white electric car driving the crew, in their white and black suits, to the pad.',
      facts: [
        'On 21 December 2015 a Falcon 9 first stage flew back and landed at Cape Canaveral, the first booster of an orbital rocket to do so.',
        'On 30 May 2020 Crew Dragon carried NASA\'s Bob Behnken and Doug Hurley to the International Space Station: the first crew launched by a company, from the pad Apollo 11 used.',
        'Crews ride to the pad in white Tesla Model X cars.',
        'The first Falcon Heavy, on 6 February 2018, carried a Tesla Roadster with a dummy called Starman into an orbit around the Sun that crosses the orbit of Mars.',
        'Starship, the biggest rocket ever flown, is tested from Starbase in Texas.',
      ],
      partners: 'Flies NASA\'s crews and cargo to the International Space Station, and has carried astronauts from Europe, Japan, Canada and other countries.',
      link: 'https://www.spacex.com/', linkLabel: 'SpaceX',
    },
  };
  const launchSiteFor = q => Object.keys(LAUNCH_SITES).find(k => LAUNCH_SITES[k].query.test(q)) ?? null;

  // Rockets, top to bottom: [width, height, colour] in art pixels; boosters on both sides; a tower on top if crewed.
  const LAUNCH_ROCKETS = {
    sls: { tower: 4, body: [[3, 3, '#eef2f8'], [5, 6, '#eef2f8'], [5, 26, '#e0812e']], booster: [2, 24, '#eef2f8'] },
    soyuz: { tower: 3, body: [[4, 7, '#eef2f8'], [4, 6, '#b8bfcc'], [4, 18, '#d6dae2']], booster: [2, 13, '#d6dae2'], cone: true },
    lm2f: { tower: 4, body: [[4, 8, '#eef2f8'], [4, 8, '#e6e9ee'], [4, 18, '#eef2f8']], booster: [2, 12, '#e6e9ee'], cone: true },
    ariane6: { tower: 0, body: [[3, 2, '#eef2f8'], [5, 8, '#eef2f8'], [5, 26, '#e6e9ee']], booster: [2, 14, '#eef2f8'] },
    lvm3: { tower: 0, body: [[4, 2, '#eef2f8'], [6, 7, '#eef2f8'], [4, 26, '#e6e9ee']], booster: [3, 17, '#d6dae2'], cone: true },
    h3: { tower: 0, body: [[3, 2, '#eef2f8'], [5, 8, '#eef2f8'], [5, 1, '#7d8596'], [5, 8, '#d98a46'], [5, 1, '#b86a30'], [5, 18, '#d98a46']], booster: null },
    falcon9: { tower: 0, body: [[4, 4, '#eef2f8'], [4, 1, '#151a2c'], [4, 3, '#eef2f8'], [4, 8, '#eef2f8'], [4, 2, '#151a2c'], [4, 26, '#eef2f8']], booster: null, legs: true },
  };
  // Vehicles, in sprite rows with CRAFT_INK letters; the rocket on the train is drawn lying down.
  const LAUNCH_VEHICLES = {
    crawler: ['y.y.y.y.y.y.y.', 'yyyyyyyyyyyyyy', 'mmmmmmmmmmmmmm', 'mllllllllllllm', 'dxdxdxdxdxdxdx'],
    train: ['......wwwwwwwwwwwwwwwwlm', '.PPP..sssssssssssssssss.', 'OpPP.mmmmmmmmmmmmmmmmmm.', 'OpPP.mmmmmmmmmmmmmmmmmm.', '.x.x.x...x.......x...x..'],
    bus: ['.wwwwwwwww', 'wEwEwEwEww', 'wwwwwwwwww', '.xx....xx.'],
    truck: ['lllll.www.', 'lllll.wEww', 'lllllwwwww', '.xx....xx.'],
    tesla: ['..wwwww..', '.wEEwEEw.', 'wwwwwwwww', '.xx...xx.'],
  };

  // A rocket standing on `base`, `px` wide per art pixel and `v` screen pixels per art row (v < px squeezes it into
  // a small card). Returns its height in screen pixels.
  function drawLaunchRocket(ctx, x, base, px, v, key) {
    const r = LAUNCH_ROCKETS[key], rows = n => Math.max(1, Math.round(n * v));
    const H = r.body.reduce((n, [, h]) => n + rows(h), 0) + (r.tower ? rows(r.tower) : 0);
    let y = base - H;
    if (r.tower) { ctx.fillStyle = '#b8bfcc'; ctx.fillRect(x - Math.floor(px / 2), y, px, rows(r.tower)); y += rows(r.tower); }   // the escape tower
    for (const [w, h, colour] of r.body) {
      ctx.fillStyle = colour;
      ctx.fillRect(x - Math.floor(w * px / 2), y, w * px, rows(h));
      y += rows(h);
    }
    const coreW = r.body[r.body.length - 1][0], left = x - Math.floor(coreW * px / 2), right = left + coreW * px;
    if (r.booster) {
      const [bw, bh, colour] = r.booster;
      for (const bx of [left - bw * px, right]) {
        ctx.fillStyle = colour;
        ctx.fillRect(bx, base - rows(bh), bw * px, rows(bh));
        if (r.cone) { ctx.fillStyle = '#b8bfcc'; ctx.fillRect(bx, base - rows(bh), bw * px, Math.max(1, px >> 1)); }   // their pointed tops
        ctx.fillStyle = '#454b5e';
        ctx.fillRect(bx, base - Math.max(1, px >> 1), bw * px, Math.max(1, px >> 1));   // the nozzles
      }
    }
    ctx.fillStyle = '#454b5e';
    ctx.fillRect(left, base - Math.max(1, px >> 1), coreW * px, Math.max(1, px >> 1));
    if (r.legs) { ctx.fillStyle = '#151a2c'; ctx.fillRect(left - px, base - 2 * px, px, 2 * px); ctx.fillRect(right, base - 2 * px, px, 2 * px); }
    return H;
  }

  function drawLaunchVehicle(ctx, rows, x, y, px, flip) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      ctx.fillStyle = CRAFT_INK[ch];
      ctx.fillRect(x + (flip ? row.length - 1 - i : i) * px, y + j * px, px, px);
    }));
  }

  function drawLaunchCrew(ctx, x, y, px, crew, t) {
    for (let k = 0; k < 3; k++) {
      const cx = x + k * 4 * px, step = REDUCED_MOTION ? 0 : Math.round((Math.sin(t * 6 + k) + 1) / 2) * px;
      ctx.fillStyle = '#eef2f8'; ctx.fillRect(cx, y - 5 * px, 2 * px, 2 * px);        // helmet
      ctx.fillStyle = '#9fd8ff'; ctx.fillRect(cx + px, y - 4 * px, px, px);            // visor
      ctx.fillStyle = crew.suit; ctx.fillRect(cx, y - 3 * px, 2 * px, 2 * px);         // suit
      ctx.fillStyle = crew.trim; ctx.fillRect(cx, y - 2 * px, 2 * px, px);             // trim
      ctx.fillStyle = crew.suit; ctx.fillRect(cx - (step ? 1 : 0), y - px, px, px); ctx.fillRect(cx + px + (step ? 1 : 0), y - px, px, px);   // legs, walking
    }
  }

  // Each pad's own structures, as its photos show them. gantry: a lattice tower beside the rocket with an access arm
  // near the top (NASA's mobile launcher, grey; Jiuquan's service tower, blue; 39A's crew tower, near black). arms:
  // Soyuz's support arms closing round it (orange). masts: lattice lightning towers either side (red and white at
  // Tanegashima), with orange swing arms on one side at Sriharikota.
  function drawLaunchPad(ctx, pad, rx, road, H, px, rocket) {
    const coreW = rocket.body[rocket.body.length - 1][0], half = Math.ceil(coreW * px / 2) + (rocket.booster ? rocket.booster[0] * px : 0);
    const lattice = (x, top, width, colour, stripe) => {
      for (let y = top; y < road; y += px) {
        const band = Math.floor((y - top) / (4 * px));
        ctx.fillStyle = stripe && band % 2 ? stripe : colour;
        ctx.fillRect(x, y, px, px); ctx.fillRect(x + width - px, y, px, px);   // the two legs
        if (((y - top) / px) % 3 === 0) ctx.fillRect(x, y, width, px);       // cross bars
      }
    };
    if (pad.kind === 'gantry') {
      const gw = pad.w * px, gx = rx + half + 2 * px, top = road - H - 3 * px;
      lattice(gx, top, gw, pad.colour);
      ctx.fillStyle = pad.colour;
      ctx.fillRect(gx + px, top, gw - 2 * px, 2 * px);   // the tower's top
      ctx.fillRect(rx + Math.ceil(coreW * px / 2), road - Math.round(H * 0.82), gx - rx - Math.ceil(coreW * px / 2), px);   // the access arm
    } else if (pad.kind === 'arms') {
      ctx.fillStyle = pad.colour;
      const reach = Math.round(H * 0.45), spread = half + 6 * px;
      for (let k = 0; k <= reach; k += px) {   // two trusses leaning in from the ground to the rocket's waist
        const off = Math.round(spread - (spread - half) * (k / reach));
        ctx.fillRect(rx - off - px, road - k, 2 * px, px);
        ctx.fillRect(rx + off - px, road - k, 2 * px, px);
      }
    } else {
      const gap = half + 8 * px, top = road - H - 5 * px;
      lattice(rx - gap - 3 * px, top, 3 * px, pad.colour, pad.stripe);
      lattice(rx + gap, top, 3 * px, pad.colour, pad.stripe);
      if (pad.arms) {   // swing arms from an umbilical tower on the right
        ctx.fillStyle = '#7d8596'; ctx.fillRect(rx + half + 3 * px, road - Math.round(H * 0.8), px, Math.round(H * 0.8));
        ctx.fillStyle = pad.arms;
        for (const f of [0.3, 0.5, 0.7]) ctx.fillRect(rx + Math.ceil(coreW * px / 2), road - Math.round(H * f), half - Math.ceil(coreW * px / 2) + 4 * px, px);
      }
    }
  }

  // The window view. `full` is the egg's own scene (a window frame, the site's name on the strip); without it, the
  // Galleria card. `silhouette` (an unfound card) draws only the rocket, so the card shows a shape, not a block.
  function drawLaunchSite(ctx, w, h, t, key, full = false, silhouette = false) {
    const s = LAUNCH_SITES[key], r = LAUNCH_ROCKETS[s.rocket];
    const usable = full ? h - STRIP - 3 : h, px = usable >= 120 ? 2 : 1;
    const horizon = Math.round(usable * 0.6), road = Math.round(usable * 0.9);
    const tall = r.body.reduce((n, [, n2]) => n + n2, 0) + r.tower;
    const v = Math.min(px, (road - Math.round(usable * 0.12)) / tall);   // squeeze the rocket into a small card
    const rx = Math.round(w * 0.72);
    if (silhouette) { drawLaunchRocket(ctx, Math.round(w / 2), road, px, v, s.rocket); return; }
    for (let y = 0; y < horizon; y++) {   // the sky, deep above and pale near the horizon
      ctx.fillStyle = y < horizon * 0.55 ? s.sky[0] : s.sky[1];
      ctx.fillRect(0, y, w, 1);
    }
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(Math.round(w * 0.88), Math.round(usable * 0.1), 3 * px, 3 * px);   // the Sun
    ctx.fillStyle = s.far;   // the sea, or the far land
    for (let x = 0; x < w; x++) {
      const bump = s.sea ? 0 : Math.round(2 * hash(`far${key}${x >> 3}`));
      ctx.fillRect(x, horizon - 2 - bump, 1, 2 + bump);
    }
    ctx.fillStyle = s.ground; ctx.fillRect(0, horizon, w, usable - horizon);
    ctx.fillStyle = s.road; ctx.fillRect(0, road, w, Math.max(1, px));
    const b = s.building, bx = Math.round(w * 0.06);   // the assembly building
    const bw = Math.min(b.w * px, Math.round(w * 0.22)), bh = Math.min(b.h * px, Math.round((road - 2) * 0.8));
    ctx.fillStyle = b.wall; ctx.fillRect(bx, road - bh, bw, bh);
    if (b.side) {   // the VAB: dark grey panels down its side, a tall pale door with a dark frame (NASA's photos)
      ctx.fillStyle = b.side; ctx.fillRect(bx + bw - Math.ceil(bw / 4), road - bh, Math.ceil(bw / 4), bh);
      ctx.fillStyle = b.trim; ctx.fillRect(bx + Math.floor(bw / 4) - 1, road - Math.round(bh * 0.8) - 1, Math.ceil(bw / 3) + 2, Math.round(bh * 0.8) + 1);
      ctx.fillStyle = '#c9ced6'; ctx.fillRect(bx + Math.floor(bw / 4), road - Math.round(bh * 0.8), Math.ceil(bw / 3), Math.round(bh * 0.8));
    } else {   // a hangar: bands and a tall dark door
      ctx.fillStyle = b.trim;
      for (let y = road - bh + 2 * px; y < road - 2 * px; y += 4 * px) ctx.fillRect(bx, y, bw, 1);
      ctx.fillStyle = '#454b5e'; ctx.fillRect(bx + Math.floor(bw / 3), road - Math.round(bh * 0.7), Math.ceil(bw / 3), Math.round(bh * 0.7));
    }
    const lift = s.pad.platform ? 3 * px : 0;   // the pad: a launch platform, the rocket, its own towers
    if (lift) { ctx.fillStyle = '#7d8596'; ctx.fillRect(rx - 9 * px, road - lift, 18 * px, lift); }
    const H = drawLaunchRocket(ctx, rx, road - lift, px, v, s.rocket) + lift;
    drawLaunchPad(ctx, s.pad, rx, road, H, px, LAUNCH_ROCKETS[s.rocket]);
    const rows = LAUNCH_VEHICLES[s.vehicle], vw = rows[0].length * px;   // the vehicle, back and forth
    const from = bx + bw + (s.crew && full ? 14 : 2) * px, span = Math.max(0, rx - 8 * px - vw - from);   // past the crew
    const cycle = REDUCED_MOTION ? 0.25 : (t / 14) % 1, there = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
    drawLaunchVehicle(ctx, rows, from + Math.round(span * there), road - rows.length * px, px, cycle >= 0.5);
    if (s.crew && full) drawLaunchCrew(ctx, bx + bw + 2 * px, road, px, s.crew, t);   // waiting outside the building
    const drift = REDUCED_MOTION ? 0 : Math.round(Math.sin(t / 3) * 3 * px);   // the craft it is known for, overhead
    craftSprite(ctx, s.craft, Math.round(w * 0.3) + drift, Math.round(usable * 0.08), px);
    if (!full) return;
    ctx.fillStyle = '#2b3566';   // the window frame
    ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, 0, 3, usable); ctx.fillRect(w - 3, 0, 3, usable);
    ctx.fillRect(0, usable, w, 3);
    ctx.fillStyle = '#0b1024'; ctx.fillRect(0, h - STRIP, w, STRIP);
    pixelText(ctx, s.title, Math.round((w - textWidth(s.title)) / 2), h - STRIP + 8, '#ffd34d');
  }

  function showLaunchSite(key, updateHash = true) {
    const s = LAUNCH_SITES[key];
    selected = null;
    ++selectToken;
    title.textContent = s.title;
    const link = `<a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${esc(s.linkLabel)} ↗</a>`;
    info.innerHTML = `
      <p class="big">★ ${esc(s.title)} ★</p>
      <p>The launch site of ${esc(s.who)}, in ${esc(s.place)}. Out of the window: ${esc(s.window)} Overhead drifts
         <b>${esc(s.craftName)}</b>.</p>
      <h3 class="facts-title">FROM HERE</h3>
      <ul class="facts">${s.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <h3 class="facts-title">WITH OTHERS</h3>
      <p>${esc(s.partners)}</p>
      <p>More: ${link}. Other programmes have launch sites too: try another space agency's name.</p>
      <p class="note">Pixel art by the Kepler Star Map from public photos of the real hardware: an impression, not an
        official image, with no agency logos · you found an easter egg!</p>`;
    setScene({ custom: seconds => drawLaunchSite(sctx, SW, SH, seconds, key, true) });
    if (updateHash) setHash('#' + encodeURIComponent(s.hash));
  }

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
    if (updateHash) setHash('#Roadster');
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

  // ---------------------------------------------------------------- every explorer beyond Earth orbit (HX-2)
  // "explorers" / "deep space probes": every craft from every country that left Earth orbit, where it went, what it
  // carried and where it landed (data/explorers.js, scripts/knowledge/export_explorers.py, from GCAT's records in
  // knowledge/exploration/), with a filter by space programme and by world. Not an easter egg: a reference page. The
  // craft the map draws from NASA JPL Horizons open there; a craft that is itself an easter egg keeps its name hidden
  // ("???") until the explorer finds it, as the SPACECRAFT page does.
  const EXPLORERS_QUERY = /^(the )?((all |every )?(explorers|space ?probes|deep space (probes|craft|missions)|planetary (probes|missions))( beyond earth( orbit)?)?)$/i;
  // Where each world sits in the drawing (the filter's groups; the Sun's group holds L1, L2 and craft round the Sun).
  const EXPLORER_WORLDS = {
    'High Earth orbit': ['EARTH', '#4a8fd6', 3], 'Moon': ['MOON', '#c8c8c8', 2], 'Sun': ['SUN', '#ffd34d', 5],
    'Mercury': ['MERCURY', '#a8a29a', 2], 'Venus': ['VENUS', '#e8c27a', 3], 'Mars': ['MARS', '#d0603a', 2],
    'Jupiter': ['JUPITER', '#d8a070', 5], 'Saturn': ['SATURN', '#e0c080', 4], 'Uranus': ['URANUS', '#8fd8e0', 3],
    'Neptune': ['NEPTUNE', '#4a70e0', 3], 'Small worlds': ['SMALL WORLDS', '#b09070', 1], 'Beyond': ['BEYOND', '#9a7ad6', 1],
  };

  // The drawing's order: out from the Sun, Earth and the Moon in their place, the small worlds where most of them are.
  const EXPLORER_ORDER = ['Sun', 'Mercury', 'Venus', 'High Earth orbit', 'Moon', 'Mars', 'Small worlds', 'Jupiter',
    'Saturn', 'Uranus', 'Neptune', 'Beyond'];

  let explorersLoad = null;
  function loadExplorers() {
    if (!explorersLoad) {
      explorersLoad = loadScript('data/explorers.js').then(() => window.STARMAP_EXPLORERS);
      explorersLoad.catch(() => { explorersLoad = null; });
    }
    return explorersLoad;
  }

  // The easter eggs a craft's name would give away, still to be found: the explorer finds them by name first.
  const explorerKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function explorerSecret(name) {
    const key = explorerKey(name);
    if (!key || progress.ach['grand-tour']) return null;
    return EGGS.find(e => ['craft', 'kepler', 'roadster'].includes(e.kind) && !progress.eggs[e.id] &&
      [e.name, e.query].some(w => { const t = explorerKey(w); return t === key || (t.length >= 5 && key.includes(t)); })) || null;
  }
  // A hidden egg's own words blanked from the rest of the row ("asteroid Psyche" gives Psyche away).
  const explorerBlank = (text, egg) => !egg ? text : String(egg.name).split(/[\s-]+/)
    .filter(w => w.length >= 4 && !COMMON_WORDS.has(w.toLowerCase()))
    .reduce((t, w) => t.replace(new RegExp(`\\b${w.replace(/[^A-Za-z0-9]/g, '')}\\b`, 'gi'), '???'), text);

  const explorerState = { programme: '', world: '', groups: {} };

  // The easter egg a craft still is, if any: a map craft not found yet, or a name an egg would give away.
  const explorerEgg = e => (e.h && !e.k && !craftFoundByName(e.h) ? EGG.get(craftEggId(e.h)) || { name: e.h } : null)
    || explorerSecret(e.n) || explorerSecret(e.o);

  function explorerRow(e, names) {
    const egg = explorerEgg(e);
    const blank = text => esc(explorerBlank(text, egg));
    const who = blank(names[e.s] || e.s || 'unknown');
    const trail = (e.to || []).map(([to, when]) => `${blank(to)}${when ? ` <span class="dim">${esc(when)}</span>` : ''}`)
      .join(' → ');
    const landed = e.l ? `; landed on ${blank(e.l[0])}${e.l[1] ? ` (${blank(e.l[1])})` : ''}` : '';
    const carried = (e.c || []).map(([n, world]) => {
      const secret = explorerSecret(n);
      return `${secret ? '???' : blank(n)}${world ? ` (landed on ${blank(world)})` : ''}`;
    }).join(', ');
    const name = egg ? `??? <span class="dim">(an easter egg: search its name to find it)</span>`
      : `${esc(e.n)}${e.o ? ` <span class="dim">(${esc(e.o)})</span>` : ''}`;
    const open = e.h && !egg ? ` <button type="button" class="linkish" data-craft="${esc(e.k ? 'Spacecraft' : e.h)}" aria-label="${esc(e.n)} on the map">ON THE MAP</button>` : '';
    const record = e.r && !egg ? ` · <a href="${esc(e.r)}" target="_blank" rel="noopener noreferrer" aria-label="NASA record: ${esc(e.n)}">NASA record</a>` : '';
    const [vehicle, site, mass] = e.v || [];
    const launch = [vehicle && `on a ${blank(vehicle)}`, site && `from ${blank(site)}`, mass && blank(mass)].filter(Boolean);
    return `<li><b>${name}</b> · ${who} · launched ${esc(e.y || '?')}${launch.length ? ` ${launch.join(' ')}` : ''}${open}${record}
      ${trail ? `<br>${trail}` : ''}${landed}${carried ? `<br>Carried: ${carried}` : ''}</li>`;
  }

  function renderExplorers(data) {
    const names = Object.fromEntries(data.programmes.map(([s, n]) => [s, n]));
    const { programme, world } = explorerState;
    const inProgramme = data.explorers.filter(e => !programme || e.s === programme);
    explorerState.groups = Object.fromEntries(data.groups.map(g => [g, inProgramme.filter(e => e.g.includes(g)).length]));
    const shown = inProgramme.filter(e => !world || e.g.includes(world));
    const list = info.querySelector('.explorers-list'), count = info.querySelector('.explorers-count');
    if (count) count.textContent = `Showing ${fmt(shown.length)} of ${fmt(data.explorers.length)}.`;
    if (list) list.innerHTML = shown.map(e => explorerRow(e, names)).join('') || '<li>None: try another filter.</li>';
    list?.querySelectorAll('[data-craft]').forEach(b => b.addEventListener('click', () => lookup(b.dataset.craft)));
  }

  function showExplorers(updateHash = true, startWorld = '') {   // startWorld: open on one (a flight log's link, 30g)
    selected = null;
    const token = ++selectToken;
    title.textContent = 'EXPLORERS';
    info.innerHTML = '<p class="status">Loading…</p>';
    if (updateHash) setHash('#Explorers');
    Object.assign(explorerState, { programme: '', world: startWorld, groups: {} });
    loadExplorers().then(data => {
      if (token !== selectToken) return;
      const first = data.explorers[0];
      info.innerHTML = `
        <p class="big">★ BEYOND EARTH ORBIT ★</p>
        <p><b>${esc(fmt(data.explorers.length))}</b> craft from <b>${esc(fmt(data.programmes.length))}</b> space programmes
          have left Earth orbit since ${esc(first.n)} in ${esc((first.y || '').slice(0, 4))}, with
          <b>${esc(fmt(data.carried))}</b> more that rode on them (landers, rovers, probes and sample capsules). Each one's
          path: every world it flew past, orbited or landed on, in order, with the date it got there. Pick a space
          programme or a world to narrow the list.</p>
        <p class="explorers-filters">
          <label>Programme <select class="explorers-programme"><option value="">All programmes</option>
            ${data.programmes.map(([s, n, k]) => `<option value="${esc(s)}">${esc(n)} (${esc(fmt(k))})</option>`).join('')}</select></label>
          <label>World <select class="explorers-world"><option value="">Every world</option>
            ${data.groups.map(g => `<option value="${esc(g)}"${g === startWorld ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
        </p>
        <p class="explorers-count" role="status"></p>
        <ul class="facts explorers-list"></ul>
        <p class="note">Records: ${esc(data.credit)}, read ${esc(data.generated)}; an independent catalogue, not yet checked
          by a person. GCAT counts a craft's trip in phases: a flyby of Earth on the way out is listed, and the date is
          when it reached each world. Launch vehicle, site and mass: ${data.nasa ? `${esc(data.nasa.source)}, read
          ${esc(data.nasa.retrieved)}` : 'NASA NSSDCA'}, where its record's launch date agrees with GCAT's. ON THE MAP opens a craft the map draws where NASA JPL
          Horizons puts it today. Also try SPACECRAFT, TELESCOPES and ROADSTER.</p>`;
      const programme = info.querySelector('.explorers-programme'), world = info.querySelector('.explorers-world');
      programme.addEventListener('change', () => { explorerState.programme = programme.value; renderExplorers(data); });
      world.addEventListener('change', () => { explorerState.world = world.value; renderExplorers(data); });
      renderExplorers(data);
    }, () => { if (token === selectToken) info.innerHTML = '<p>The explorers could not be loaded; check your connection.</p>'; });
    setScene({ custom: seconds => drawExplorersScene(seconds) });
  }

  // Earth and the worlds in a row, with how many of the list went to each; a probe flies out to the chosen world.
  function drawExplorersScene(seconds) {
    const h = SH - STRIP, keys = EXPLORER_ORDER, home = keys.indexOf('High Earth orbit');
    sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 50; k++) {
      sctx.fillStyle = k % 6 ? '#1e2550' : '#4a5590';
      sctx.fillRect(Math.floor(hash(`ex${k}`) * SW), Math.floor(hash(`ey${k}`) * h), 1, 1);
    }
    const step = (SW - 24) / (keys.length - 1), cy = Math.round(h / 2) + 4;
    const at = i => Math.round(12 + i * step);
    sctx.fillStyle = '#1e2550'; sctx.fillRect(at(0), cy, at(keys.length - 1) - at(0), 1);
    keys.forEach((g, i) => {
      const [label, colour, r] = EXPLORER_WORLDS[g], x = at(i), chosen = explorerState.world === g;
      if (r > 1) disc(sctx, x, cy, r, colour);
      else { sctx.fillStyle = colour; sctx.fillRect(x - 1, cy - 1, 2, 2); sctx.fillRect(x + 2, cy + 1, 1, 1); }
      const n = String(explorerState.groups[g] ?? '');
      pixelText(sctx, n, x - Math.round(textWidth(n) / 2), cy - 16 - (i % 2) * 8, chosen ? '#ffd34d' : '#e8ecff');
      if (chosen) pixelText(sctx, label, Math.max(2, Math.min(SW - textWidth(label) - 2, x - Math.round(textWidth(label) / 2))), cy + 10, '#ffd34d');
    });
    const target = keys.indexOf(explorerState.world);
    if (target >= 0 && target !== home) {   // a probe on its way from Earth to the chosen world, then again
      const f = REDUCED_MOTION ? 1 : Math.min(1, (seconds % 5) / 4);
      const px = Math.round(at(home) + (at(target) - at(home)) * f);
      sctx.fillStyle = '#fff3c4'; sctx.fillRect(px - 1, cy - 4, 3, 1); sctx.fillRect(px, cy - 5, 1, 3);
    }
    sctx.fillStyle = '#0b1024'; sctx.fillRect(0, SH - STRIP, SW, STRIP);
    const label = explorerState.world ? `TO ${EXPLORER_WORLDS[explorerState.world][0]}` : 'EVERY EXPLORER BEYOND EARTH ORBIT';
    pixelText(sctx, label, Math.round((SW - textWidth(label)) / 2), SH - STRIP + 8, '#ffd34d');
  }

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
      ${solarLink(from, 'NASA')}</li>`).join('');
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
    if (updateHash) setHash('#Outer-Solar-System');
    loadProfileMoons().then(() => {
      if (token !== selectToken) return;
      const solar = window.STARMAP_SOLAR, out = solar.outer;
      const study = t => `<li><b>${esc(t.name)}</b> <span class="badge">${esc(t.status)}</span>
        <ul class="facts">${t.lines.map(l => `<li>"${esc(l)}"</li>`).join('')}</ul>
        <span class="dim">From the study's own summary: ${solarLink(t.source)}, ${esc(t.dates)}.</span></li>`;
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

  // ---------------------------------------------------------------- Galleria: the easter-egg game
  // The ⚙ button opens the Galleria. Every easter egg starts as a black silhouette with a question mark,
  // its name blanked out and a clue underneath; typing the right name in the search bar finds it: the
  // drawing glows, a pop-up appears in the corner, and its card in the Galleria shows the pixel art next
  // to the real thing (web/gallery/, credits in data/gallery.js) with its story. Achievements reward
  // exploring the rest of the page. Progress lives only in this browser (localStorage).
  const EGGS = [
    { id: 'sun', name: 'Solar System', kind: 'sun', ref: 'solar-system-montage', query: 'Solar System', toast: 'HOME SWEET HOME',
      clue: 'Eight worlds circle me, and on one of them, someone is reading this.',
      story: 'The Sun and its planets formed about 4.6 billion years ago from a collapsing cloud of gas and dust. It is the only system we know of with life, and the only one Kepler could never see: its view looked away from home.' },
    { id: 'pluto', name: 'Pluto', kind: 'dwarf', ref: 'pluto', query: 'Pluto', toast: 'DWARF PLANET DISCOVERED',
      clue: 'A planet for 76 years, then demoted. I still wear a heart.',
      story: 'Clyde Tombaugh found Pluto in 1930 at Lowell Observatory by comparing photographs night after night. In 2006 the IAU made it a dwarf planet. In July 2015 New Horizons flew past and found mountains of water ice and a heart-shaped plain of nitrogen ice, Tombaugh Regio.' },
    { id: 'ceres', name: 'Ceres', kind: 'dwarf', ref: 'ceres', query: 'Ceres', toast: 'QUEEN OF THE BELT',
      clue: 'Found on New Year\'s Day 1801 and called a planet, then an asteroid, now something in between. I live among the rocks between Mars and Jupiter.',
      story: 'Giuseppe Piazzi found Ceres on 1 January 1801. About 940 km across, it is the largest object in the asteroid belt. NASA\'s Dawn orbited it from 2015 to 2018 and found that the bright spots in Occator crater are salts left by briny water seeping up from below.' },
    { id: 'haumea', name: 'Haumea', kind: 'dwarf', ref: null, query: 'Haumea', toast: 'SPINNING EGG',
      clue: 'I spin so fast that I\'ve been stretched into an egg, and I wear a ring.',
      story: 'Haumea turns once every 3.9 hours, so fast that it has stretched into an egg about 2,300 km long. A ring was found around it in 2017, the first around a dwarf planet. Its two moons are named after daughters of the Hawaiian goddess Haumea.',
      link: 'https://science.nasa.gov/dwarf-planets/haumea/', linkLabel: "see NASA's Haumea page" },
    { id: 'makemake', name: 'Makemake', kind: 'dwarf', ref: null, query: 'Makemake', toast: 'EASTER DISCOVERY',
      clue: 'Found just after Easter, I\'m named after a god of the island famous for its giant stone heads.',
      story: 'Mike Brown\'s team found Makemake in 2005, just after Easter, and named it after the creator god of Rapa Nui (Easter Island). Reddish-brown and coated in frozen methane, it is about 1,430 km across. Hubble spotted a small dark moon around it in 2016.',
      link: 'https://science.nasa.gov/dwarf-planets/makemake/', linkLabel: "see NASA's Makemake page" },
    { id: 'eris', name: 'Eris', kind: 'dwarf', ref: 'eris', query: 'Eris', toast: 'GODDESS OF DISCORD',
      clue: 'When I was found, astronomers had to decide what a planet is, and Pluto lost its title.',
      story: 'Found in 2005, Eris is about Pluto\'s size but more massive. A tenth "planet" forced the question, and in 2006 the IAU defined planets for the first time: Pluto, Eris and Ceres became dwarf planets. Its moon Dysnomia is named after the daughter of Eris, the Greek goddess of strife.' },
    { id: 'martian', name: 'Martian Man', kind: 'martian', ref: 'mars-habitat', query: 'Martian Man', toast: 'BOTANIST OF MARS',
      refs: [['martian-gardens', 'MARS SOIL CROPS'], ['acidalia', 'ACIDALIA'], ['pathfinder', 'PATHFINDER'], ['veggie', 'SPACE GARDEN']],
      film: ['https://www.20thcenturystudios.com/movies/the-martian', "the film's Hab and greenhouse: The Martian (20th Century Studios)"],
      clue: 'Left behind on the red planet, I grew potatoes to stay alive. What do you call a man who lives on Mars?',
      story: 'A nod to Andy Weir\'s 2011 novel and the 2015 film. The real science: Martian soil holds toxic perchlorates that a farm would have to wash out, NASA has grown crops in simulated Martian soil, and astronauts first ate space-grown lettuce on the ISS in August 2015. The pictures are NASA\'s, used as references for the pixel farm.' },
    { id: 'kepler', name: 'Kepler', kind: 'kepler', ref: 'kepler', query: 'Kepler', toast: 'PLANET HUNTER AWAKENED',
      clue: 'I stared at one patch of sky for four years. Every pixel on this map is a star I watched. (I may be hiding on the map.)',
      story: 'Launched in March 2009, Kepler watched about 150,000 stars in Cygnus and Lyra for the tiny dips of passing planets. When two of its four reaction wheels failed, engineers balanced it against sunlight for the K2 mission. It ran out of fuel in 2018; its last command, on 15 November, was a "goodnight".' },
    { id: 'iss', name: 'International Space Station', kind: 'craft', art: 'iss', ref: 'iss', query: 'ISS', toast: 'CREW ABOARD',
      clue: 'Sixteen sunrises a day, and people have lived inside me since the year 2000.',
      story: 'Built in orbit from 1998 by the space agencies of the United States, Russia, Europe, Japan and Canada, piece by piece over dozens of launches. Crews have lived aboard without a break since November 2000, and it is big enough to see from the ground with your own eyes.' },
    { id: 'hubble', name: 'Hubble Space Telescope', kind: 'craft', art: 'hubble', ref: 'hubble', query: 'Hubble', toast: 'DEEP FIELD',
      clue: 'Above the air since 1990, I was launched with a blurry mirror, fixed by astronauts, and showed us the age of the universe.',
      story: 'NASA and ESA\'s Hubble Space Telescope was carried up by Space Shuttle Discovery on 24 April 1990. Its mirror turned out to be slightly the wrong shape, and in 1993 astronauts fitted it with corrective optics in orbit. Five servicing missions later, it has taken more than a million observations, from the Hubble Deep Field to the expanding universe.' },
    { id: 'hailmary', name: 'Hail Mary', kind: 'fiction', art: 'hailmary', ref: null, query: 'Hail Mary', toast: 'AMAZE AMAZE AMAZE',
      clue: 'A ship from a story by the author of The Martian, sent to the one nearby star that isn\'t fading. Look near Tau Ceti.',
      story: 'A nod to Andy Weir\'s 2021 novel Project Hail Mary and its 2026 film: a lone astronaut wakes up on the ship Hail Mary at Tau Ceti, sent to learn why the Sun and the nearby stars are dimming, all but this one. The dimming is the thing Kepler measured, star by star. Tau Ceti and its four planet candidates are real; the story\'s planet, Adrian, is not.',
      link: 'https://exoplanetarchive.ipac.caltech.edu/overview/tau%20Cet', linkLabel: "see Tau Ceti in NASA's Exoplanet Archive" },
    { id: 'voyager', name: 'Voyager 1', kind: 'craft', art: 'voyager', ref: 'voyager', query: 'Voyager 1', toast: 'INTERSTELLAR SIGNAL',
      clue: 'The farthest human-made object. I took the Pale Blue Dot, and in 2012 I was first to leave the Sun\'s bubble.',
      story: 'Launched on 5 September 1977, Voyager 1 flew past Jupiter (1979) and Saturn (1980), then headed up out of the planets\' plane. On 14 February 1990 it turned round and took the Pale Blue Dot, Earth from 6 billion km. In August 2012 it became the first spacecraft in interstellar space. It carries a Golden Record of sounds and pictures of Earth, and its signal takes most of a day to reach us.' },
    { id: 'voyager2', name: 'Voyager 2', kind: 'craft', art: 'voyager', ref: 'voyager', query: 'Voyager 2', toast: 'ICE GIANTS VISITED',
      clue: 'Launched first, but numbered second. I\'m still the only visitor Uranus and Neptune have ever had.',
      story: 'Launched on 20 August 1977, two weeks before its twin, Voyager 2 rode a line-up of the outer planets that happens once every 175 years: Jupiter (1979), Saturn (1981), Uranus (1986) and Neptune (1989), the Grand Tour. It found Neptune\'s Great Dark Spot and Triton\'s geysers, and crossed into interstellar space in November 2018. It carries its own Golden Record.' },
    { id: 'newHorizons', name: 'New Horizons', kind: 'craft', art: 'newHorizons', ref: 'new-horizons', query: 'New Horizons', toast: 'KUIPER BELT REACHED',
      clue: 'I flew past a heart in 2015 and a snowman on New Year\'s Day 2019.',
      story: 'Launched in January 2006, the fastest launch of any spacecraft at the time, New Horizons reached Pluto in July 2015 after nine and a half years. On 1 January 2019 it flew past Arrokoth, a two-lobed "snowman" in the Kuiper Belt. It carries some of the ashes of Clyde Tombaugh, who discovered Pluto.' },
    { id: 'jwst', name: 'James Webb Space Telescope', kind: 'craft', art: 'jwst', ref: 'jwst', query: 'JWST', toast: 'PARKED AT L2',
      clue: 'Eighteen golden eyes behind a parasol the size of a tennis court, a million and a half kilometres from home.',
      story: 'Launched on Christmas Day 2021 by NASA, ESA and the Canadian Space Agency, Webb unfolded its 6.5 m mirror of 18 gold-coated hexagons and its five-layer sunshield on the way to Sun-Earth L2. It sees infrared light: the first galaxies, newborn stars and the air of exoplanets.' },
    { id: 'euclid', name: 'Euclid', kind: 'craft', art: 'euclid', ref: 'euclid', query: 'Euclid', toast: 'DARK UNIVERSE MAPPED',
      clue: 'Named after the father of geometry, I measure the shape of the dark universe.',
      story: 'ESA\'s Euclid launched in July 2023 to Sun-Earth L2. It is mapping billions of galaxies across a third of the sky to learn how dark matter and dark energy shaped the universe.' },
    { id: 'soho', name: 'SOHO', kind: 'craft', art: 'soho', ref: 'soho', query: 'SOHO', toast: 'SUN WATCHER ONLINE',
      clue: 'Built to watch the Sun for two years, I\'m still at it, and I have found thousands of comets by accident.',
      story: 'The Solar and Heliospheric Observatory (ESA and NASA) launched in December 1995 to Sun-Earth L1. Planned for two years, it has watched the Sun for decades, and its pictures have revealed more than 5,000 comets, most of them spotted by volunteers.' },
    { id: 'parker', name: 'Parker Solar Probe', kind: 'craft', art: 'parker', ref: 'parker-solar-probe', query: 'Parker Solar Probe', toast: 'TOUCHED THE SUN',
      clue: 'The first spacecraft named after a living person. I fly through the Sun\'s atmosphere.',
      story: 'Launched in 2018 and named after solar physicist Eugene Parker, who came to watch. On 24 December 2024 it passed about 6.1 million km from the Sun\'s surface at around 690,000 km/h, the fastest any human-made object has ever gone, protected by its carbon heat shield.' },
    { id: 'solarOrbiter', name: 'Solar Orbiter', kind: 'craft', art: 'solarOrbiter', ref: 'solar-orbiter', query: 'Solar Orbiter', toast: 'OVER THE POLES',
      clue: 'Venus keeps pushing me higher, so I can see the Sun\'s poles.',
      story: 'ESA and NASA\'s Solar Orbiter launched in 2020. Flybys of Venus tilt its orbit out of the planets\' plane, and in 2025 it sent back the first pictures ever taken of the Sun\'s poles.' },
    { id: 'bepi', name: 'BepiColombo', kind: 'craft', art: 'bepi', ref: null, query: 'BepiColombo', toast: 'MERCURY BOUND',
      clue: 'Two orbiters, one ride, heading for the smallest planet.',
      story: 'ESA and Japan\'s JAXA launched BepiColombo in 2018 with two orbiters stacked together, using flybys of Earth, Venus and Mercury itself to slow down enough to stay at Mercury. It is named after Giuseppe "Bepi" Colombo, who worked out how Mariner 10 could fly past Mercury three times.',
      link: 'https://www.esa.int/missions/about-us/directorates/science/bepicolombo' },
    { id: 'juno', name: 'Juno', kind: 'craft', art: 'juno', ref: 'juno', query: 'Juno', toast: 'JOVIAN ORBIT',
      clue: 'Named after a goddess who could see through clouds, I circle the king of the planets.',
      story: 'Launched in 2011, Juno reached Jupiter in July 2016 and swoops over its poles, peering under the clouds, mapping giant polar cyclones and, later, the volcanoes of Io. It was the first solar-powered spacecraft to work at Jupiter.' },
    { id: 'clipper', name: 'Europa Clipper', kind: 'craft', art: 'clipper', ref: 'europa-clipper', query: 'Europa Clipper', toast: 'OCEAN WORLD BOUND',
      clue: 'NASA\'s biggest planetary explorer, off to study an ocean hidden under ice.',
      story: 'Launched in October 2024, Europa Clipper spans more than 30 m with its solar arrays, the largest NASA has built for a planetary mission. From 2030 it will fly past Jupiter\'s moon Europa dozens of times to find out whether the ocean under its ice could support life.' },
    { id: 'juice', name: 'JUICE', kind: 'craft', art: 'juice', ref: null, query: 'JUICE', toast: 'ICY MOONS AHEAD',
      clue: 'Three icy moons are on my list, and I plan to settle around the biggest.',
      story: 'ESA\'s Jupiter Icy Moons Explorer launched in April 2023. After reaching Jupiter in 2031 it will study Europa, Callisto and Ganymede, then become the first spacecraft to orbit a moon of another planet: Ganymede.',
      link: 'https://www.esa.int/missions/about-us/directorates/science/juice' },
    { id: 'lucy', name: 'Lucy', kind: 'craft', art: 'lucy', ref: 'lucy', query: 'Lucy', toast: 'TROJAN TOUR',
      clue: 'Named after a famous fossil (itself named after a Beatles song), I visit the asteroids that share Jupiter\'s orbit.',
      story: 'Launched in October 2021, Lucy is touring the Trojan asteroids, fossils of planet formation that lead and trail Jupiter around the Sun; that is why it shares its name with the Lucy fossil. Its two round solar arrays are each about 7 m across.' },
    { id: 'psyche', name: 'Psyche', kind: 'craft', art: 'psyche', ref: 'psyche', query: 'Psyche', toast: 'METAL WORLD BOUND',
      clue: 'My engines glow blue, and my destination may be the metal heart of a broken planet.',
      story: 'Launched in October 2023 on a Falcon Heavy, Psyche pushes itself with electric Hall thrusters that glow blue. It is on its way to asteroid 16 Psyche, which may be the exposed metal core of an early planet, arriving in 2029.' },
    { id: 'apex', name: 'OSIRIS-APEX', kind: 'craft', art: 'apex', ref: 'osiris-apex', query: 'OSIRIS-APEX', toast: 'SAMPLE RETURNED',
      clue: 'I brought a piece of an asteroid home, then changed my name and chased another.',
      story: 'As OSIRIS-REx it touched asteroid Bennu in 2020 and dropped its sample in the Utah desert on 24 September 2023. Renamed OSIRIS-APEX, it is heading for asteroid Apophis, arriving in 2029 just after Apophis passes very close to Earth.' },
    { id: 'mro', name: 'Mars Reconnaissance Orbiter', kind: 'craft', art: 'mro', ref: 'mars-reconnaissance-orbiter', query: 'MRO', toast: 'IN MARS ORBIT',
      clue: 'From orbit, I photographed a rover\'s parachute on its way down.',
      story: 'Mars Reconnaissance Orbiter has circled Mars since 2006. Its HiRISE camera sees details the size of a desk; it photographed Curiosity hanging from its parachute in 2012, and it relays much of the rovers\' data to Earth.' },
    { id: 'odyssey', name: 'Mars Odyssey', kind: 'craft', art: 'odyssey', ref: 'mars-odyssey', query: 'Mars Odyssey', toast: 'LONG ODYSSEY',
      clue: 'Named after a science-fiction film, I became the longest-working spacecraft at another planet.',
      story: '2001 Mars Odyssey, named after Arthur C. Clarke\'s "2001: A Space Odyssey", reached Mars in October 2001. It found signs of water ice just under the surface and relayed messages for rovers and landers for over two decades.' },
    { id: 'mex', name: 'Mars Express', kind: 'craft', art: 'mex', ref: 'mars-express', query: 'Mars Express', toast: 'EUROPE AT MARS',
      clue: 'Europe\'s first mission to another planet. I lost my lander, and found it again 11 years later.',
      story: 'ESA\'s Mars Express arrived in December 2003. It has mapped Mars in 3D, and its radar found signs of liquid water under the south polar ice. Its lander, Beagle 2, went silent; in 2015 it was spotted on the surface, almost fully unfolded.' },
    { id: 'tgo', name: 'ExoMars', kind: 'craft', art: 'tgo', ref: 'trace-gas-orbiter', query: 'ExoMars', toast: 'SNIFFING MARS',
      clue: 'I sniff the Martian air for traces of methane.',
      story: 'The ExoMars Trace Gas Orbiter, built by ESA and Roscosmos, arrived in 2016 to measure rare gases such as methane in Mars\'s atmosphere, and relays data from NASA\'s rovers.' },
    { id: 'curiosity', name: 'Curiosity', kind: 'craft', art: 'curiosity', ref: 'curiosity', query: 'Curiosity', toast: 'WHEELS ON MARS',
      clue: 'A car-sized laboratory that played "Happy Birthday" to itself on another planet.',
      story: 'Lowered into Gale Crater by a rocket-powered "sky crane" on 6 August 2012, Curiosity showed that the crater once held a lake that could have supported microbes, and has been climbing Mount Sharp ever since. On its first anniversary it hummed "Happy Birthday" with its sample instrument.' },
    { id: 'perseverance', name: 'Perseverance', kind: 'craft', art: 'perseverance', ref: 'perseverance', query: 'Perseverance', toast: 'LIFTOFF ON MARS',
      clue: 'I collect rock samples in tubes, and I brought a little helicopter along.',
      story: 'Perseverance landed in Jezero Crater, an ancient river delta, on 18 February 2021. It seals rock samples in tubes for a future trip to Earth, and it carried Ingenuity, the first aircraft to fly on another planet: 72 flights instead of the planned five.' },
    { id: 'zhurong', name: 'Zhurong', kind: 'craft', art: 'zhurong', ref: 'zhurong', query: 'Zhurong', toast: 'FIRE STAR ROVER',
      clue: 'Named after a god of fire, I drove across a northern plain on Mars and took a selfie with a camera I left on the ground.',
      story: 'China\'s Tianwen-1 mission put its lander and the rover Zhurong on Utopia Planitia on 14 May 2021. Zhurong drove about 1.9 km, scanned the ground beneath it with radar, and photographed itself with its lander using a small camera it had dropped. It went to sleep for the Martian winter in May 2022 and has not woken up.' },
    { id: 'lunokhod', name: 'Lunokhod 1', kind: 'craft', art: 'lunokhod', ref: 'lunokhod', query: 'Lunokhod', toast: 'FIRST WHEELS ON THE MOON',
      refs: [['earthrise-lro', 'EARTH FROM LRO'], ['earthrise-apollo17', 'APOLLO 17'], ['earthrise-apollo16', 'APOLLO 16']],
      clue: 'Steered by television from a quarter of a million miles away, I was the first rover on another world, in 1970. I shut my lid every night.',
      story: "The Soviet Luna 17 landed on Mare Imbrium on 17 November 1970, and Lunokhod 1 rolled down its ramp: the first rover to drive on another world. Drivers on Earth steered it by its TV pictures for eleven lunar days, about 10.5 km, closing its solar lid each lunar night. In 2010 NASA's Lunar Reconnaissance Orbiter photographed it where it stopped." },
    { id: 'yutu2', name: 'Yutu-2', kind: 'craft', art: 'yutu2', ref: 'change-4', query: 'Yutu 2', toast: 'RABBIT ON THE FAR SIDE',
      clue: 'A jade rabbit on the side of the Moon that never faces Earth. A magpie bridge carries my messages home.',
      story: "China's Chang'e 4 made the first landing on the Moon's far side on 3 January 2019, in Von Karman crater, and its rover Yutu-2 (\"Jade Rabbit 2\") drove off to explore. Since Earth is never in the sky there, the relay satellite Queqiao passes its signals along. It sleeps through every lunar night and became the longest-working rover on the Moon." },
    { id: 'spirit', name: 'Spirit', kind: 'craft', art: 'spirit', ref: 'mer-rover', query: 'Spirit', toast: 'TWIN ON THE HILLS',
      clue: 'One of twins sent in 2004. I climbed a hill named after an astronaut, and kept driving backwards on a broken wheel.',
      story: 'Spirit landed in Gusev Crater on 4 January 2004, the first of NASA\'s twin Mars Exploration Rovers. Built to last 90 sols, it explored for six years, climbed Husband Hill, and even its broken wheel made a discovery: dragging through the soil, it uncovered silica left by ancient hot springs.' },
    { id: 'opportunity', name: 'Opportunity', kind: 'craft', art: 'opportunity', ref: 'opportunity-rover', query: 'Opportunity', toast: 'MARATHON ON MARS',
      clue: 'The other twin of 2004. Built for 90 days, I lasted over 14 years and drove more than a marathon. My friends called me Oppy.',
      story: 'Opportunity landed on Meridiani Planum on 25 January 2004 and found blueberry-sized balls of hematite that formed in water. It drove 45.16 km, crossed crater after crater, and worked for 5,111 sols until a planet-wide dust storm darkened its solar panels in June 2018.' },
    { id: 'sojourner', name: 'Sojourner', kind: 'craft', art: 'sojourner', ref: 'pathfinder', query: 'Sojourner', toast: 'FIRST WHEELS ON MARS',
      clue: 'The first wheels on another planet: I rolled off my lander on 4 July 1997, no bigger than a microwave oven.',
      story: 'Mars Pathfinder landed in Ares Vallis on 4 July 1997, bouncing in on airbags, and its little rover Sojourner became the first to drive on another planet. Planned for a week, it worked for 83 sols, studying rocks named after cartoon characters. In The Martian, the stranded astronaut digs up Pathfinder and uses it to talk to Earth.' },
    { id: 'roadster', name: 'Roadster', kind: 'roadster', art: 'roadster', ref: null, query: 'Roadster', toast: 'DONT PANIC',
      clue: 'A red car with a dummy at the wheel, going round the Sun since 2018. Nobody has seen me since that March.',
      story: 'The first Falcon Heavy, on 6 February 2018, carried a Tesla Roadster with a mannequin called Starman into an orbit around the Sun that crosses the orbit of Mars. Telescopes followed it for six weeks; since then NASA JPL has calculated where it is, and the map draws it there.' },
    // The launch sites through the window (47j-launch-sites.js): search a space programme by name.
    { id: 'site-nasa', name: 'NASA', kind: 'site', site: 'nasa', ref: null, query: 'NASA', toast: 'WE CHOOSE TO GO',
      clue: 'Search the American space agency to look out over the pad where Apollo 11 left for the Moon.',
      story: 'NASA, the United States\' space agency since 1958, launches from the Kennedy Space Center in Florida. Its astronauts walked on the Moon from 1969 to 1972, its Space Shuttles flew from 1981 to 2011, and its probes have visited every planet. Through the window: the Vehicle Assembly Building, the crawler-transporter, and the Space Launch System on its pad.' },
    { id: 'site-russia', name: 'Roscosmos', kind: 'site', site: 'russia', ref: null, query: 'Roscosmos', toast: 'POYEKHALI',
      clue: 'Search the agency of the country that launched the first satellite and the first person into space.',
      story: 'The Soviet Union launched Sputnik 1, the first satellite, in 1957 and Yuri Gagarin, the first person in space, in 1961, both from Baikonur in Kazakhstan. Roscosmos, Russia\'s space agency today, still flies crews from the same cosmodrome on Soyuz rockets, which reach the pad lying down on a train.' },
    { id: 'site-china', name: 'CNSA', kind: 'site', site: 'china', ref: null, query: 'CNSA', toast: 'FAR SIDE PIONEERS',
      clue: 'Search the space agency of the country that first landed on the far side of the Moon.',
      story: 'China launched its first satellite in 1970 and its first astronaut, Yang Liwei, in 2003, both from Jiuquan in the Gobi desert. Its Chang\'e probes made the first landing on the Moon\'s far side in 2019 and brought back the first samples from there in 2024, and its crews live aboard their own space station, Tiangong.' },
    { id: 'site-esa', name: 'ESA', kind: 'site', site: 'esa', ref: null, query: 'ESA', toast: 'BONNE CHANCE',
      clue: 'Search Europe\'s space agency to visit its spaceport near the equator, in South America.',
      story: 'ESA, the European Space Agency, joins more than twenty countries. It launches from Europe\'s Spaceport in Kourou, French Guiana, close to the equator: the James Webb Space Telescope, Rosetta and JUICE all left from there. Through the window stands Ariane 6, Europe\'s newest rocket.' },
    { id: 'site-india', name: 'ISRO', kind: 'site', site: 'india', ref: null, query: 'ISRO', toast: 'TOUCHDOWN NEAR THE POLE',
      clue: 'Search the space agency that first landed near the Moon\'s south pole, and reached Mars on its first try.',
      story: 'ISRO, the Indian Space Research Organisation, launches from Sriharikota, an island on India\'s east coast. Its Mars Orbiter Mission reached Mars on the first try in 2014, and in 2023 Chandrayaan-3 landed near the Moon\'s south pole, the first craft to land in that region.' },
    { id: 'site-japan', name: 'JAXA', kind: 'site', site: 'japan', ref: null, query: 'JAXA', toast: 'SAMPLES FROM AN ASTEROID',
      clue: 'Search the space agency that twice brought pieces of an asteroid back to Earth.',
      story: 'JAXA, the Japan Aerospace Exploration Agency, launches from Tanegashima, an island in the far south of Japan. Its Hayabusa probes brought back samples of two asteroids, Itokawa and Ryugu, and in 2024 its SLIM lander set down on the Moon within about 100 metres of its target.' },
    { id: 'site-spacex', name: 'SpaceX', kind: 'site', site: 'spacex', ref: null, query: 'SpaceX', toast: 'THE BOOSTER CAME BACK',
      clue: 'Search the company whose rocket boosters fly back and land, and whose crews ride to the pad in electric cars.',
      story: 'SpaceX, an American company founded in 2002, builds the Falcon 9, whose first stages land and fly again, and the Crew Dragon, which has carried astronauts to the International Space Station since 2020. In 2018 its first Falcon Heavy sent a red electric sports car past the Moon and into an orbit around the Sun.' },
    // The round moons (47m-moon-eggs.js): searching one opens its page. Hidden until found, like the dwarf planets.
    { id: 'moon', name: 'The Moon', kind: 'moon', ref: 'moon', query: 'Moon', toast: "EARTH'S COMPANION",
      clue: 'The only world beyond Earth where people have left footprints.',
      story: 'The Moon likely formed after a Mars-sized body collided with Earth several billion years ago. Its dark seas, the maria, are impact basins that filled with lava between 4.2 and 1.2 billion years ago. Twelve people walked on it, from Apollo 11 in 1969 to Apollo 17 in 1972.' },
    { id: 'io', name: 'Io', kind: 'moon', ref: null, query: 'Io', toast: 'VOLCANO WORLD',
      link: 'https://images.nasa.gov/details/PIA02308', linkLabel: "see NASA's photo of it (Galileo)",
      clue: 'Hundreds of volcanoes, and a giant planet squeezing me so hard my ground rises and falls by 100 metres.',
      story: "Galileo Galilei found it in January 1610, with Jupiter's other three big moons. Jupiter's pull squeezes it, so its rocky surface bulges up and down by as much as 100 metres. It is the most volcanically active world in the Solar System, with hundreds of volcanoes and lava fountains dozens of kilometres high." },
    { id: 'europa', name: 'Europa', kind: 'moon', ref: null, query: 'Europa', toast: 'OCEAN UNDER THE ICE',
      link: 'https://images.nasa.gov/details/PIA01295', linkLabel: "see NASA's photo of it (Galileo)",
      clue: "A shell of ice over an ocean that may hold twice as much water as all of Earth's.",
      story: "Galileo Galilei found it in 1610. Its ice shell, 15 to 25 km thick, floats on an ocean 60 to 150 km deep: a quarter of Earth's width, it may hold twice as much water as Earth's ocean. Europa Clipper, launched in 2024, is on its way to study it." },
    { id: 'ganymede', name: 'Ganymede', kind: 'moon', ref: null, query: 'Ganymede', toast: 'THE LARGEST MOON',
      link: 'https://images.nasa.gov/details/PIA00716', linkLabel: "see NASA's photo of it (Galileo)",
      clue: 'Bigger than the planet Mercury: no moon in the Solar System is larger.',
      story: "Galileo Galilei found it in 1610. The largest moon in the Solar System, bigger than Mercury and Pluto, it is the only moon known to make its own magnetic field, which lights auroras around its poles. Hubble found the best evidence yet of a saltwater ocean under its ice." },
    { id: 'callisto', name: 'Callisto', kind: 'moon', ref: null, query: 'Callisto', toast: 'FOUR BILLION YEARS OF CRATERS',
      link: 'https://images.nasa.gov/details/PIA03456', linkLabel: "see NASA's photo of it (Galileo)",
      clue: 'My surface is the oldest and most heavily cratered in the Solar System.',
      story: "Galileo Galilei found it in 1610. Jupiter's second largest moon and the third largest in the Solar System, it has a rocky, icy surface about 4 billion years old, pummelled by comets and asteroids. The Galileo spacecraft's data hint at an ocean about 250 km below the surface." },
    { id: 'mimas', name: 'Mimas', kind: 'moon', ref: null, query: 'Mimas', toast: 'ONE BIG CRATER',
      link: 'https://images.nasa.gov/details/PIA12570', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'One crater, a third as wide as I am, makes me look like a battle station from the films.',
      story: 'William Herschel found it on 17 September 1789 with his 40-foot telescope. It is not quite big enough to be perfectly round, and craters cover it; the largest, Herschel, is about 130 km wide. It circles Saturn in only 22 hours and 36 minutes.' },
    { id: 'enceladus', name: 'Enceladus', kind: 'moon', ref: null, query: 'Enceladus', toast: 'GEYSERS OF ICE',
      link: 'https://images.nasa.gov/details/PIA07800', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'Jets of water spray into space from warm cracks near my south pole.',
      story: "William Herschel found it in 1789. Geyser-like jets of water vapour and ice spray into space from warm cracks near its south pole, the tiger stripes, and feed Saturn's E ring. With its global ocean, chemistry and inner heat, it is one of the most promising places to look for life." },
    { id: 'tethys', name: 'Tethys', kind: 'moon', ref: null, query: 'Tethys', toast: 'A MOON OF ICE',
      link: 'https://images.nasa.gov/details/PIA07738', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'Almost pure water ice, with a crater 400 km wide and a valley from pole to pole.',
      story: 'Giovanni Cassini found it on 21 March 1684. Its density is 0.97 times that of water, so it is almost entirely water ice. Odysseus crater is 400 km across, and the valley Ithaca Chasma runs roughly from its north pole to its south pole.' },
    { id: 'dione', name: 'Dione', kind: 'moon', ref: null, query: 'Dione', toast: 'TWO SMALL COMPANIONS',
      link: 'https://images.nasa.gov/details/PIA07746', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'Two tiny moons share my orbit, one always ahead of me and one always behind.',
      story: "Giovanni Cassini found it on 21 March 1684, the same day as Tethys. About a third of it is a rocky core, the rest ice. It circles Saturn every 2.7 days at about the distance of our Moon from Earth, with Helene 60 degrees ahead of it and Polydeuces 60 degrees behind." },
    { id: 'rhea', name: 'Rhea', kind: 'moon', ref: null, query: 'Rhea', toast: 'A BREATH OF OXYGEN',
      link: 'https://images.nasa.gov/details/PIA06578', linkLabel: "see NASA's photo of it (Cassini)",
      clue: "Saturn's second largest moon, wrapped in a whisper of oxygen.",
      story: "Giovanni Cassini found it on 23 December 1672. Saturn's second largest moon, it is three quarters ice and one quarter rock, much like its sisters Dione and Tethys. In 2010 the Cassini spacecraft found a very thin exosphere of oxygen and carbon dioxide around it." },
    { id: 'titan', name: 'Titan', kind: 'moon', ref: null, query: 'Titan', toast: 'WORLD UNDER THE HAZE',
      link: 'https://images.nasa.gov/details/PIA14602', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'The only moon with thick air, and under it rain, rivers and seas that are not water.',
      story: "Christiaan Huygens found it on 25 March 1655. Saturn's largest moon is the only moon known to have a substantial atmosphere. Under its golden haze are clouds, rain, rivers, lakes and seas of liquid methane and ethane, and deep down an ocean of water." },
    { id: 'iapetus', name: 'Iapetus', kind: 'moon', ref: null, query: 'Iapetus', toast: 'TWO FACES',
      link: 'https://images.nasa.gov/details/PIA08384', linkLabel: "see NASA's photo of it (Cassini)",
      clue: 'One side of me is as dark as coal, the other as bright as snow.',
      story: 'Giovanni Cassini found it on 25 October 1671. One hemisphere is as dark as coal and the other far brighter, so it has been called the yin and yang of Saturn\'s moons. A ridge of mountains 10 km high runs around its equator.' },
    { id: 'miranda', name: 'Miranda', kind: 'moon', ref: null, query: 'Miranda', toast: 'PATCHWORK MOON',
      link: 'https://images.nasa.gov/details/PIA18185', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: 'Pieced together like a patchwork, with canyons twelve times as deep as the Grand Canyon.',
      story: 'Gerard Kuiper found it in photographs on 16 February 1948, the last of Uranus\'s moons found before Voyager 2. Only about 470 km across, it has one of the strangest landscapes in the Solar System: three huge "coronae" of ridges and valleys, and cliffs so tall that a dropped rock would take about 10 minutes to fall.' },
    { id: 'ariel', name: 'Ariel', kind: 'moon', ref: null, query: 'Ariel', toast: 'THE YOUNGEST FACE',
      link: 'https://images.nasa.gov/details/ARC-1986-A86-7036', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: "The brightest of a giant's five big moons, with the youngest face among them.",
      story: "William Lassell, an English brewer who built his own telescopes, found it on 24 October 1851. Its surface looks the youngest of Uranus's moons, with few large craters, and is crossed by fault-bounded valleys. It is named after a spirit in Shakespeare's The Tempest." },
    { id: 'umbriel', name: 'Umbriel', kind: 'moon', ref: null, query: 'Umbriel', toast: 'THE DARK ONE',
      link: 'https://images.nasa.gov/details/PIA00040', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: 'The darkest of five, with a strange bright ring on my face.',
      story: "William Lassell found it on 24 October 1851, the same night as Ariel. The darkest of Uranus's large moons, it reflects only 16 percent of the light that reaches it, and nobody knows what darkened it. Voyager 2 saw a bright ring about 140 km across on its surface." },
    { id: 'titania', name: 'Titania', kind: 'moon', ref: null, query: 'Titania', toast: 'QUEEN OF THE FAIRIES',
      link: 'https://images.nasa.gov/details/PIA00036', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: 'The largest moon of the tilted planet, named after a fairy queen.',
      story: "William Herschel found it on 11 January 1787, six years after he found Uranus itself. Uranus's largest moon, about 1,600 km across, it has fault valleys up to about 1,600 km long, signs that its crust was once pulled apart. It is named after the queen of the fairies in A Midsummer Night's Dream." },
    { id: 'oberon', name: 'Oberon', kind: 'moon', ref: null, query: 'Oberon', toast: 'KING OF THE FAIRIES',
      link: 'https://images.nasa.gov/details/PIA00034', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: 'Named after a fairy king, the farthest of five, with a mountain about 6 km tall.',
      story: "William Herschel found it on 11 January 1787, the same night as Titania. Uranus's second largest and outermost big moon is heavily cratered and made of roughly half ice and half rock, and at least one mountain rises about 6 km from its surface. Voyager 2 is the only spacecraft to have seen it up close, in January 1986." },
    { id: 'triton', name: 'Triton', kind: 'moon', ref: null, query: 'Triton', toast: 'THE BACKWARDS MOON',
      link: 'https://images.nasa.gov/details/PIA02212', linkLabel: "see NASA's photo of it (Voyager 2)",
      clue: 'I circle my planet the wrong way round, and geysers of nitrogen erupt from my frost.',
      story: "William Lassell found it on 10 October 1846, just 17 days after Neptune itself was found. The only large moon that orbits backwards, against its planet's spin, it is probably a Kuiper Belt world that Neptune captured. Voyager 2 flew past in 1989 and saw active geysers on its frozen nitrogen surface." },
    { id: 'charon', name: 'Charon', kind: 'moon', ref: null, query: 'Charon', toast: 'HALF A DOUBLE',
      link: 'https://images.nasa.gov/details/PIA19968', linkLabel: "see NASA's photo of it (New Horizons)",
      clue: 'Half the size of the world I circle, so we are called a double.',
      story: "James Christy and Robert Harrington found it in June 1978, when Pluto's images looked strangely stretched. At half Pluto's size it is the largest moon compared with its parent, and the two always show each other the same face. New Horizons flew past in July 2015 and saw its red north pole." },
  ];
  const EGG = new Map(EGGS.map(e => [e.id, e]));
  const CRAFT_EGGS = EGGS.filter(e => e.kind === 'craft' && e.id !== 'iss').length;

  // Achievements, by group (the Achievements tab shows them in this order). Secret ones show "???" until earned.
  const ACHIEVEMENTS = [
    { g: 'EXPLORER', id: 'first-light', title: 'FIRST LIGHT', how: 'Open your first star system.' },
    { g: 'EXPLORER', id: 'star-hopper', title: 'STAR HOPPER', how: 'Open 10 different star systems.' },
    { g: 'EXPLORER', id: 'census', title: 'GALACTIC CENSUS', how: 'Open 50 different star systems.' },
    { g: 'EXPLORER', id: 'dice', title: 'ROLL OF THE DICE', how: 'Let the 🎲 pick a system for you.' },
    { g: 'EXPLORER', id: 'ghost', title: 'GHOST HUNTER', how: 'Visit a system that has only unconfirmed planets.' },
    { g: 'EXPLORER', id: 'oracle', title: 'FORTUNE TELLER', how: 'Open the 🏆 next-planets list.' },
    { g: 'EXPLORER', id: 'link', title: 'SIGNAL RECEIVED', how: 'Open a shared view link.' },
    { g: 'FAMOUS WORLDS', id: 'first-rock', title: 'FIRST ROCK', how: 'Visit Kepler-10, home of the first rocky planet Kepler found.' },
    { g: 'FAMOUS WORLDS', id: 'eight-worlds', title: 'EIGHT WORLDS', how: 'Visit Kepler-90: eight planets, as many as our Solar System.' },
    { g: 'FAMOUS WORLDS', id: 'cousin', title: "EARTH'S COUSIN", how: 'Visit Kepler-452, a Sun-like star with a world on a 385-day orbit.' },
    { g: 'FAMOUS WORLDS', id: 'eden', title: 'FIRST EDEN', how: 'Visit Kepler-186, where the first Earth-size planet in a habitable zone was found.' },
    { g: 'FAMOUS WORLDS', id: 'puff', title: 'SUPER PUFF', how: 'Visit Kepler-51, whose planets are about as dense as cotton candy.' },
    { g: 'FAMOUS WORLDS', id: 'tiny', title: 'TINY WORLD', how: 'Visit Kepler-37, home of a planet smaller than Mercury.' },
    { g: 'FAMOUS WORLDS', id: 'ocean-world', title: 'OCEAN WORLD', how: 'Visit Kepler-138, where two planets are likely water worlds.' },
    { g: 'FAMOUS WORLDS', id: 'moon-hunter', title: 'MOON HUNTER', how: 'Visit both giant planets that may have a moon: Kepler-1625 and Kepler-1708.' },
    { g: 'SCIENCE', id: 'goldilocks', title: 'GOLDILOCKS', how: 'Light up the habitable-zone systems on the map.' },
    { g: 'SCIENCE', id: 'double', title: 'DOUBLE TROUBLE', how: 'Visit a system with more than one star.' },
    { g: 'SCIENCE', id: 'lava', title: 'LAVA WORLD', how: 'Visit a planet hotter than 1,500 K.' },
    { g: 'SCIENCE', id: 'ancient', title: 'ANCIENT LIGHT', how: 'Open a star so far away its light left before the Great Pyramid was built.' },
    { g: 'SCIENCE', id: 'flare', title: 'FLARE WATCHER', how: 'Catch a red dwarf flaring.' },
    { g: 'SCIENCE', id: 'transit', title: 'TRANSIT WITNESS', how: "Watch a system edge-on with KEPLER'S VIEW." },
    { g: 'SCIENCE', id: 'scale', title: 'MIND THE GAP', how: 'Switch a system to TRUE SCALE.' },
    { g: "STAR GAZER'S GUESSES", id: 'believer', title: 'BELIEVER', how: 'Open a candidate Star Gazer rates 90% likely or more.' },
    { g: "STAR GAZER'S GUESSES", id: 'skeptic', title: 'SKEPTIC', how: 'Open a candidate Star Gazer rates 10% or less.' },
    { g: "STAR GAZER'S GUESSES", id: 'meet-star-gazer', title: 'MEET STAR GAZER', how: 'Search for the AI that scored every candidate on the map.' },
    { g: "STAR GAZER'S GUESSES", id: 'meet-colossus', title: 'THE EXPERIMENT', how: "Search for Star Gazer's experimental rival, the giant-planet specialist." },
    { g: "STAR GAZER'S GUESSES", id: 'coin', title: 'COIN FLIP', how: "Open a candidate Star Gazer can't decide on (40 to 60%)." },
    { g: 'MAP AND TOOLS', id: 'depth', title: 'DEPTH PERCEPTION', how: 'Turn the map sideways with DEPTH.' },
    { g: 'MAP AND TOOLS', id: 'chips', title: 'CHIP CHECK', how: "Switch Kepler's camera chips (CCDS) off or on." },
    { g: 'MAP AND TOOLS', id: 'eagle', title: 'EAGLE EYE', how: 'Zoom the map all the way in.' },
    { g: 'MAP AND TOOLS', id: 'cartographer', title: 'CARTOGRAPHER', how: 'Hop across 25 stars in a row with the arrow keys.' },
    { g: 'MAP AND TOOLS', id: 'highlighter', title: 'HIGHLIGHTER', how: 'Try every highlight filter under the map in one visit.' },
    { g: 'MAP AND TOOLS', id: 'sky', title: 'SKY PHOTOGRAPHER', how: 'Open the real sky photo of a star.' },
    { g: 'MAP AND TOOLS', id: 'cosmic-zoom', title: 'COSMIC ZOOM', how: 'Step through every sector of the universe, from Kepler\'s field to the oldest light.' },
    { g: 'MAP AND TOOLS', id: 'space-farmer', title: 'SPACE FARMER', how: 'Watch the farm on Mars bring in a whole crop.' },
    { g: 'MAP AND TOOLS', id: 'eco', title: 'ECO MODE', how: 'Switch the animation to battery saver.' },
    { g: 'EASTER EGGS', id: 'curious', title: 'CURIOUS MIND', how: 'Find your first easter egg.' },
    { g: 'EASTER EGGS', id: 'mission-control', title: 'MISSION CONTROL', how: 'Find five spacecraft.' },
    { g: 'EASTER EGGS', id: 'red-fleet', title: 'RED PLANET FLEET', how: 'Find every mission at Mars: four orbiters and two rovers.' },
    { g: 'EASTER EGGS', id: 'lunar-drivers', title: 'LUNAR DRIVERS', how: 'Find both rovers that drove on the Moon.' },
    { g: 'EASTER EGGS', id: 'rover-roster', title: 'ROVER ROSTER', how: 'Find every rover, on Mars and on the Moon.' },
    { g: 'EASTER EGGS', id: 'jupiter-crew', title: "JUPITER'S ENTOURAGE", how: 'Find Juno, Europa Clipper, JUICE and Lucy.' },
    { g: 'EASTER EGGS', id: 'sun-chasers', title: 'SUN CHASERS', how: 'Find the three spacecraft that study the Sun.' },
    { g: 'EASTER EGGS', id: 'l2', title: 'L2 NEIGHBOURS', how: 'Find both telescopes parked at Sun-Earth L2.' },
    { g: 'EASTER EGGS', id: 'dwarf-king', title: 'DWARF KING', how: 'Find all five dwarf planets.' },
    { g: 'EASTER EGGS', id: 'interstellar', title: 'ROAD TO INTERSTELLAR', how: 'Find Voyager 1, Voyager 2 and New Horizons, heading out of the Solar System.' },
    { g: 'EASTER EGGS', id: 'photo-finish', title: 'PHOTO FINISH', how: 'Slide a Galleria photo all the way into pixel art.' },
    { g: 'EASTER EGGS', id: 'curator', title: 'CURATOR', how: 'Open ten found cards in the Galleria in one visit.' },
    { g: 'EASTER EGGS', id: 'grand-tour', title: 'GRAND TOUR', how: "Find every easter egg, like the Voyagers' tour of the planets." },
    { g: 'WARDROBE', id: 'first-outfit', title: 'DRESS-UP DAY', how: 'Visit the lost astronaut again and see them in their first outfit.' },
    { g: 'WARDROBE', id: 'visiting-hours', title: 'VISITING HOURS', how: 'Visit the lost astronaut on three different days.' },
    { g: 'WARDROBE', id: 'rare-threads', title: 'RARE THREADS', how: 'Find a rare outfit in the astronaut\'s wardrobe.' },
    { g: 'WARDROBE', id: 'runway', title: 'STAR OF THE RUNWAY', how: 'Find an epic outfit in the astronaut\'s wardrobe.' },
    { g: 'WARDROBE', id: 'walk-in-closet', title: 'WALK-IN CLOSET', how: 'Collect seven outfits.' },
    { g: 'WARDROBE', id: 'space-wardrobe', title: 'SPACE WARDROBE', how: 'Collect all fifteen outfits.' },
    { g: 'WARDROBE', id: 'houston', title: 'HOUSTON, WE HAVE A PROBLEM', how: 'Find the legendary Texas cowboy hat, the rarest outfit of all.', secret: true },
    { g: 'SKY WATCH', id: 'comet-catcher', title: 'COMET CATCHER', how: 'Catch a comet passing over the map.' },
    { g: 'SKY WATCH', id: 'rock-hound', title: 'ROCK HOUND', how: 'Catch an asteroid tumbling across the map.' },
    { g: 'SKY WATCH', id: 'tail-chaser', title: 'TAIL CHASER', how: 'Catch five comets.' },
    { g: 'SKY WATCH', id: 'asteroid-catcher', title: 'ASTEROID CATCHER', how: 'Catch ten asteroids.' },
    { g: 'SKY WATCH', id: 'shooting-star', title: 'SHOOTING STAR', how: 'Catch a meteor burning up over the Earth, seen from the space station.' },
    { g: 'SKY WATCH', id: 'meteor-catcher', title: 'METEOR CATCHER', how: 'Catch ten meteors from the space station.' },
    { g: 'SKY WATCH', id: 'ufo-spotter', title: 'UFO SPOTTER', how: 'Catch the flying saucer. It rarely shows up.' },
    { g: 'SKY WATCH', id: 'what-was-that', title: 'WHAT WAS THAT?', how: 'See the asteroid that sometimes follows the flying saucer.', secret: true },
    { g: 'TWO SUNS', id: 'tatooine', title: 'TATOOINE', how: 'Visit a planet with two suns.' },
    { g: 'TWO SUNS', id: 'double-sunset', title: 'DOUBLE SUNSET', how: 'Visit every system on the map whose planets circle two stars.' },
    { g: 'PREDICTIONS', id: 'first-call', title: 'FIRST CALL', how: 'Make your own call on a candidate: planet or not?' },
    { g: 'PREDICTIONS', id: 'prophet', title: 'PROPHET', how: 'Be proven right by NASA for the first time.' },
    { g: 'PREDICTIONS', id: 'seer', title: 'ORACLE', how: 'Be proven right by NASA five times.' },
    { g: 'PREDICTIONS', id: 'cassandra', title: 'CASSANDRA', how: 'Call a false positive that Star Gazer believed in, and be proven right.' },
    { g: 'PREDICTIONS', id: 'contrarian', title: 'CONTRARIAN', how: 'Be right three times when Star Gazer was wrong.' },
    { g: 'PREDICTIONS', id: 'patience', title: 'PATIENCE OF A STAR', how: 'Have a call settled a year or more after you made it.' },
    { g: 'DAILY SKY', id: 'daily', title: 'MYSTERY SOLVED', how: 'Find the mystery star of the day (in the Galleria).' },
    { g: 'DAILY SKY', id: 'streak', title: 'WEEK OF WONDERS', how: 'Solve the daily mystery seven days in a row.' },
    { g: 'TOURS', id: 'first-tour', title: 'FIRST TOUR', how: "Complete a guided tour (in the Galleria's TOURS tab)." },
    { g: 'TOURS', id: 'historic-tour', title: 'HISTORIC DISCOVERIES', how: 'Complete the Worlds That Changed Astronomy tour.' },
    { g: 'TOURS', id: 'cousins-tour', title: 'EARTH ANALOG TOUR', how: "Complete the Earth's Distant Cousins tour." },
    { g: 'TOURS', id: 'ten-expeditions', title: 'TEN EXPEDITIONS', how: 'Complete ten daily expeditions.' },
    { g: 'SOLAR SYSTEM', id: 'where-people-walked', title: 'WHERE PEOPLE WALKED', how: "Open the Moon's page (from Earth's moons): the only other world people have walked on." },
    { g: 'SOLAR SYSTEM', id: 'hidden-oceans', title: 'HIDDEN OCEANS', how: "Open the pages of Europa, Ganymede, Enceladus and Titan: the moons NASA's pages say hide oceans under their ice." },
    { g: 'SOLAR SYSTEM', id: 'galilean', title: 'GALILEAN MOONS', how: "Find Jupiter's four big moons, the ones Galileo Galilei saw in 1610." },
    { g: 'SOLAR SYSTEM', id: 'saturn-seven', title: "SATURN'S SEVEN", how: "Find Saturn's seven round moons." },
    { g: 'SOLAR SYSTEM', id: 'uranus-five', title: "URANUS'S FIVE", how: "Find Uranus's five round moons, named after characters of Shakespeare and Pope." },
    { g: 'SOLAR SYSTEM', id: 'round-moons', title: 'ROUND MOONS', how: 'Open the profiles of all 19 round moons.' },
    { g: 'SOLAR SYSTEM', id: 'edge-of-the-sun', title: 'EDGE OF THE SUN', how: 'Open the outer Solar System: the Kuiper Belt, the scattered disk and the detached objects.' },
    { g: 'SOLAR SYSTEM', id: 'flight-log', title: 'FLIGHT LOG', how: "From a world's flight log, open a craft on the SPACECRAFT map." },
    { g: 'SECRET', id: 'patient', title: 'PATIENT OBSERVER', how: 'Watch one system for two minutes. Kepler watched for four years.', secret: true },
    { g: 'SECRET', id: 'night', title: 'NIGHT SHIFT', how: 'Go stargazing after midnight.', secret: true },
    { g: 'SECRET', id: 'hollow', title: 'NO SIGNAL', how: "Search for things that aren't there five times in one visit.", secret: true },
    { g: 'SECRET', id: 'so-close', title: 'SO CLOSE', how: 'Search a hidden name with a letter or two wrong.', secret: true },
    { g: 'SECRET', id: 'lost-in-orbit', title: 'LOST IN ORBIT', how: 'Catch the flare drifting across the universe.', secret: true },
    { g: 'SECRET', id: 'speedrun', title: 'WARP SPEED', how: 'Find three new easter eggs within one minute.', secret: true },
    { g: 'SECRET', id: 'goodnight', title: 'GOODNIGHT KEPLER', how: 'Visit on 15 November, the day Kepler was switched off in 2018.', secret: true },
    { g: 'SECRET', id: 'launch-day', title: 'LAUNCH DAY', how: 'Visit on 7 March, the day Kepler launched in 2009.', secret: true },
    { g: 'THE FINAL MISSION', id: 'star-gazer', title: 'TRUE STAR GAZER', how: 'Open every star system on the map.' },   // visible from day 1 (ACHIEVEMENTS_V2.md section 7)
  ];
  // Difficulty, shown by the trophy (49-ranks.js): bronze, silver, gold; secret ones get the galaxy cup.
  const TIER_OF = {
    rare: ['star-hopper', 'first-rock', 'eight-worlds', 'cousin', 'eden', 'puff', 'tiny', 'ocean-world', 'moon-hunter', 'hidden-oceans', 'galilean', 'uranus-five', 'edge-of-the-sun', 'double', 'lava', 'ancient', 'flare',
           'believer', 'skeptic', 'coin', 'highlighter', 'l2', 'interstellar', 'photo-finish', 'tatooine', 'prophet', 'patience', 'daily', 'cosmic-zoom', 'rare-threads', 'walk-in-closet',
           'tail-chaser', 'ufo-spotter', 'lunar-drivers', 'meet-colossus', 'historic-tour', 'cousins-tour'],
    epic: ['census', 'cartographer', 'dwarf-king', 'asteroid-catcher', 'meteor-catcher', 'runway', 'space-wardrobe', 'mission-control', 'red-fleet', 'rover-roster', 'jupiter-crew', 'sun-chasers', 'curator', 'grand-tour',
           'double-sunset', 'seer', 'cassandra', 'contrarian', 'streak', 'ten-expeditions', 'saturn-seven', 'round-moons'],
  };
  for (const a of ACHIEVEMENTS) {
    a.tier = a.id === 'star-gazer' ? 'legend' : a.secret ? 'secret' : TIER_OF.rare.includes(a.id) ? 'rare' : TIER_OF.epic.includes(a.id) ? 'epic' : 'common';
  }
  // Visiting these systems earns a famous-world achievement.
  const FAMOUS = { 'Kepler-10': 'first-rock', 'Kepler-90': 'eight-worlds', 'Kepler-452': 'cousin', 'Kepler-186': 'eden',
                   'Kepler-51': 'puff', 'Kepler-37': 'tiny', 'Kepler-138': 'ocean-world' };
  const MOON_HOSTS = ['Kepler-1625', 'Kepler-1708'];   // their giants' candidate moons (30d-water-moons.js): MOON HUNTER
  // Finding every easter egg in a set earns a collection.
  const EGG_SETS = {
    'red-fleet': ['mro', 'odyssey', 'mex', 'tgo', 'curiosity', 'perseverance'],
    'lunar-drivers': ['lunokhod', 'yutu2'],
    'rover-roster': ['sojourner', 'spirit', 'opportunity', 'curiosity', 'perseverance', 'zhurong', 'lunokhod', 'yutu2'],
    'jupiter-crew': ['juno', 'clipper', 'juice', 'lucy'],
    'sun-chasers': ['parker', 'soho', 'solarOrbiter'],
    l2: ['jwst', 'euclid'],
    interstellar: ['voyager', 'voyager2', 'newHorizons'],
    'dwarf-king': ['pluto', 'ceres', 'haumea', 'makemake', 'eris'],
    galilean: ['io', 'europa', 'ganymede', 'callisto'],
    'saturn-seven': ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'],
    'uranus-five': ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'],
  };
  const PYRAMID_LY = 4600;   // the Great Pyramid of Giza is about 4,600 years old
  const session = { unknown: 0, hops: 0, highlights: new Set(), cards: new Set(), unlocks: [] };   // this visit only
  const ACH = new Map(ACHIEVEMENTS.map(a => [a.id, a]));

  // ---- progress (this browser only; the page works the same without storage)
  // The key and the ids never change between site updates (tests/test_web_data.py checks the ids), so a new
  // version of the page always finds what an older one saved. Ids this version doesn't know are kept, not
  // dropped, so nothing earned is lost if a later version renames or retires something.
  const PROGRESS_KEY = 'starmap.progress.v1';
  const progress = { eggs: {}, ach: {}, systems: [], toasts: true, seen: '', viewed: [], finalEmblem: 'black-hole', whiteHole: false,
                     calls: {}, notified: [],    // predictions (48b-predictions.js)
                     showcase: [], levels: {}, sound: true, soundChoice: false, clicks: true,   // trophies and the click sound (49b-trophies.js)
                     toured: false,   // first-visit tour (49c-ui.js)
                     daily: { last: '', streak: 0 }, lastExport: '', lastStars: 0,   // 49d-connect.js
                     backdrop: 'animated',   // page background (55-backdrop.js)
                     outfit: '', outfits: [], astroVisits: 0, astroLastRoll: 0, astroDry: 0, astroDays: [],   // the lost astronaut's wardrobe (47c-astronaut.js)
                     comets: 0, asteroids: 0, ufos: 0, meteors: 0,   // sky events caught (05-sky-events.js)
                     model: 'stargazer',   // the case files' score switch (48d-models.js)
                     favoriteWorld: '', motto: '',   // the explorer's identity (49h-profile.js)
                     tours: {}, expedition: { date: '', v: [] }, expeditions: [],   // tours and expeditions (49m-tours.js)
                     moons: [] };   // the moon pages opened (30e-moon-page.js)
  // parity:start (tests/test_solar_system.py runs this part in node against the account database's rules)
  const ID = /^[\w-]{1,40}$/, DATE = /^\d{4}-\d{2}-\d{2}$/, MOON_NAME = /^[A-Za-z]{2,20}$/;
  // A day that exists (not 2026-99-99, and from the year 1 on, as a database date): what the account database's is_day
  // accepts for tours and expeditions, so a save never carries one it would refuse.
  const realDay = d => typeof d === 'string' && DATE.test(d) && d >= '0001-01-01' && !Number.isNaN(Date.parse(`${d}T00:00:00Z`))
    && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
  // The most the account database keeps of each journey list (check_journeys).
  // Text the database's jsonb can store: no NUL character and no half of a surrogate pair (a lone part of an emoji),
  // either of which makes the whole save fail.
  const STORABLE = n => typeof n === 'string' && !n.includes('\0')
    && !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(n);
  const JOURNEY_LIMITS = { tours: 40, tourStops: 100, expeditionStops: 20, days: 400, moons: 40, nameChars: 60 };
  // The one place the page shapes the journeys (tours, today's expedition, the expeditions done, the moons opened) as
  // the account database accepts them: run on every merge and every save, it drops only the bad items and cuts the
  // lists to the limits. supabase/tests/journeys.test.sql (made by scripts/accounts/build_journey_cases.py) saves what
  // it makes of awkward progress, so the database is shown to accept every value it gives.
  function fitJourneys(p) {
    const names = (v, most) => (Array.isArray(v) ? [...new Set(v.filter(n => STORABLE(n)
      && [...n].length < JOURNEY_LIMITS.nameChars))].slice(0, most) : []);   // characters, as the database counts
    const tours = {};
    const saved = p.tours && typeof p.tours === 'object' && !Array.isArray(p.tours) ? p.tours : {};
    for (const [id, t] of Object.entries(saved)) {
      if (Object.keys(tours).length >= JOURNEY_LIMITS.tours) break;
      if (!ID.test(id) || id === '__proto__' || !t || typeof t !== 'object' || !realDay(t.s)) continue;
      tours[id] = { s: t.s, d: realDay(t.d) ? t.d : '', v: names(t.v, JOURNEY_LIMITS.tourStops) };
    }
    const e = p.expedition;
    return {
      tours,
      expedition: e && typeof e === 'object' && realDay(e.date) ? { date: e.date, v: names(e.v, JOURNEY_LIMITS.expeditionStops) }
        : { date: '', v: [] },
      expeditions: Array.isArray(p.expeditions) ? [...new Set(p.expeditions.filter(realDay))].sort().slice(-JOURNEY_LIMITS.days) : [],
      moons: Array.isArray(p.moons) ? [...new Set(p.moons.filter(v => typeof v === 'string' && MOON_NAME.test(v)))].slice(0, JOURNEY_LIMITS.moons) : [],
    };
  }
  // parity:end
  // the same limits as the account database (20261128020000_explorer_identity.sql); the motto uses the card's letters
  const FAVORITE = /^[A-Za-z0-9 .+'-]{0,60}$/, MOTTO = /^[A-Za-z0-9 .,/?%:-]{0,40}$/;
  function mergeProgress(saved) {   // from storage or an imported file; keeps the earliest date of each
    if (!saved || typeof saved !== 'object') return false;
    for (const kind of ['eggs', 'ach']) {
      const entries = Object.entries(saved[kind] && typeof saved[kind] === 'object' ? saved[kind] : {}).slice(0, 300);
      for (const [id, date] of entries) {
        if (!ID.test(id) || !DATE.test(String(date))) continue;
        if (!progress[kind][id] || date < progress[kind][id]) progress[kind][id] = String(date);
      }
    }
    if (Array.isArray(saved.systems)) {
      const renamed = n => (DATA.aliases || {})[n.toLowerCase()] || n;   // a system NASA lists under another name, now shown by its Kepler name
      progress.systems = [...new Set([...progress.systems, ...saved.systems.filter(n => STORABLE(n) && n.length < 60).map(renamed)])].slice(-200);
    }
    if (typeof saved.toasts === 'boolean') progress.toasts = saved.toasts;
    if (saved.model === 'colossus' || saved.model === 'stargazer') progress.model = saved.model;   // the case files' score switch
    if (typeof saved.seen === 'string' && /^[0-9a-z,]{0,80000}$/.test(saved.seen)) {   // TRUE STAR GAZER: Kepler IDs, base 36
      progress.seen = [...new Set([...progress.seen.split(','), ...saved.seen.split(',')].filter(Boolean))].join(',');
    }
    if (Array.isArray(saved.moons)) progress.moons = [...progress.moons, ...saved.moons.slice(0, 4 * JOURNEY_LIMITS.moons)];   // fitJourneys, below, keeps the good ones
    if (Array.isArray(saved.viewed)) progress.viewed = [...new Set([...progress.viewed, ...saved.viewed.filter(v => ID.test(v))])].slice(0, 300);
    if (saved.finalEmblem === 'white-dwarf' || saved.finalEmblem === 'black-hole') progress.finalEmblem = saved.finalEmblem;
    if (saved.whiteHole === true) progress.whiteHole = true;
    if (typeof saved.outfit === 'string' && ID.test(saved.outfit)) progress.outfit = saved.outfit;
    for (const k of ['astroVisits', 'astroLastRoll', 'astroDry', 'comets', 'asteroids', 'ufos', 'meteors']) {
      if (Number.isFinite(saved[k]) && saved[k] >= 0) progress[k] = Math.max(progress[k], Math.floor(saved[k]));
    }
    if (Array.isArray(saved.astroDays)) progress.astroDays = [...new Set([...progress.astroDays, ...saved.astroDays.filter(d => DATE.test(String(d)))])].slice(-30);
    if (Array.isArray(saved.outfits)) progress.outfits = [...new Set([...progress.outfits, ...saved.outfits.filter(o => typeof o === 'string' && ID.test(o))])].slice(0, 40);
    const calls = saved.calls && typeof saved.calls === 'object' ? Object.entries(saved.calls).slice(0, 2000) : [];
    for (const [koi, c] of calls) {   // [call, date, Star Gazer's call, system, Colossus's call]; the earliest call wins
      if (!/^K\d{5}\.\d{2}$/.test(koi) || !Array.isArray(c) || !['planet', 'not'].includes(c[0]) || !DATE.test(String(c[1]))) continue;
      if (progress.calls[koi] && progress.calls[koi][1] <= c[1]) continue;
      progress.calls[koi] = [c[0], c[1], ['planet', 'not'].includes(c[2]) ? c[2] : '', typeof c[3] === 'string' ? c[3].slice(0, 60) : '',
                             ['planet', 'not'].includes(c[4]) ? c[4] : ''];   // Colossus: giants only, since 1.9.9.1
    }
    if (Array.isArray(saved.showcase)) progress.showcase = saved.showcase.filter(v => typeof v === 'string' && ID.test(v)).slice(-3);
    if (saved.levels && Number.isInteger(saved.levels.census)) progress.levels.census = Math.min(3, Math.max(progress.levels.census || 0, saved.levels.census));
    // The fanfare is on unless the visitor switched it off themselves (an old saved "off" was only the old default).
    if (typeof saved.clicks === 'boolean') progress.clicks = saved.clicks;   // the click sound: on unless the player turned it off
    if (saved.soundChoice === true && typeof saved.sound === 'boolean') { progress.sound = saved.sound; progress.soundChoice = true; }
    if (saved.toured === true) progress.toured = true;
    if (typeof saved.favoriteWorld === 'string' && FAVORITE.test(saved.favoriteWorld)) progress.favoriteWorld = saved.favoriteWorld;
    if (typeof saved.motto === 'string' && MOTTO.test(saved.motto)) progress.motto = saved.motto;
    if (saved.daily && DATE.test(String(saved.daily.last)) && (!progress.daily.last || saved.daily.last > progress.daily.last)) {
      progress.daily = { last: saved.daily.last, streak: Number.isInteger(saved.daily.streak) ? Math.min(9999, Math.max(0, saved.daily.streak)) : 1 };
    }
    if (DATE.test(String(saved.lastExport))) progress.lastExport = saved.lastExport;
    if (Number.isInteger(saved.lastStars)) progress.lastStars = saved.lastStars;
    if (['animated', 'still', 'plain'].includes(saved.backdrop)) progress.backdrop = saved.backdrop;
    // tours (49m-tours.js): the earliest start and done dates win, visited stops add up
    // tours, the expedition and the expeditions done: the two sides joined (the earliest start and done dates win,
    // visited stops add up), then fitJourneys keeps what the account database accepts
    const tours = saved.tours && typeof saved.tours === 'object' && !Array.isArray(saved.tours) ? saved.tours : {};
    for (const [id, t] of Object.entries(tours).slice(0, 4 * JOURNEY_LIMITS.tours)) {   // a huge file is cut first
      if (!ID.test(id) || id === '__proto__' || !t || !realDay(t.s)) continue;
      const have = progress.tours[id] || { s: t.s, d: '', v: [] };
      const done = [have.d, realDay(t.d) ? t.d : ''].filter(Boolean).sort()[0] || '';
      progress.tours[id] = { s: t.s < have.s ? t.s : have.s, d: done, v: [...have.v, ...(Array.isArray(t.v) ? t.v.slice(0, 4 * JOURNEY_LIMITS.tourStops) : [])] };
    }
    if (saved.expedition && realDay(saved.expedition.date) && saved.expedition.date >= progress.expedition.date
        && Array.isArray(saved.expedition.v)) {
      const same = saved.expedition.date === progress.expedition.date ? progress.expedition.v : [];
      progress.expedition = { date: saved.expedition.date, v: [...same, ...saved.expedition.v.slice(0, 4 * JOURNEY_LIMITS.expeditionStops)] };
    }
    if (Array.isArray(saved.expeditions)) progress.expeditions = [...progress.expeditions, ...saved.expeditions.slice(-4 * JOURNEY_LIMITS.days)];
    Object.assign(progress, fitJourneys(progress));
    if (Array.isArray(saved.notified)) progress.notified = [...new Set([...progress.notified, ...saved.notified.filter(k => /^K\d{5}\.\d{2}$/.test(k))])];
    return true;
  }
  // Saves and backup files carry a format number (a whole number; saves from before it count as 1) and the version of
  // the game that wrote them. An older format is upgraded one step at a time as it loads. A backup file from a newer
  // format is refused (this page is out of date); progress a newer version saved in this browser is shown but never
  // saved over, so nothing it wrote is lost.
  const SAVE_FORMAT = 2;
  const SAVE_UPGRADES = { 1: saved => saved };   // 1 -> 2: the same fields; only the format number and game version are new
  const saveFormatOf = saved => (Number.isInteger(saved?.saveFormat) ? saved.saveFormat : 1);
  function upgradeSave(saved) {   // the save in this version's format, or null if it isn't one or is from a newer version
    if (!saved || typeof saved !== 'object' || saveFormatOf(saved) > SAVE_FORMAT) return null;
    for (let f = saveFormatOf(saved); f < SAVE_FORMAT; f++) saved = SAVE_UPGRADES[f](saved);
    return saved;
  }
  let storageOK = false;   // false in private windows or with site data blocked: progress lasts for this visit
  let newerSave = false;   // this browser holds progress from a newer version of the page: show it, don't overwrite it
  try {
    const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
    newerSave = !!stored && saveFormatOf(stored) > SAVE_FORMAT;
    mergeProgress(newerSave ? stored : upgradeSave(stored));
    localStorage.setItem('starmap.check', '1');
    localStorage.removeItem('starmap.check');
    storageOK = true;
  } catch { /* see above */ }
  function saveProgress() {
    if (newerSave) return;
    Object.assign(progress, fitJourneys(progress));   // never a journey value the account database would refuse
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ saveFormat: SAVE_FORMAT, gameVersion: VERSION, ...progress })); } catch { /* see above */ }
  }
  const today = () => new Date().toISOString().slice(0, 10);

  // ---- pop-ups in the corner (they never cover the drawing's controls and leave by themselves)
  const toastBox = document.getElementById('toasts');
  function toast(kind, title, text, egg, art) {
    if (!progress.toasts) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const size = art === starGazerTrophy ? 24 : 16;
    el.innerHTML = `${egg ? '<canvas width="40" height="26" aria-hidden="true"></canvas>'
      : `<canvas class="toast-art" width="${size}" height="${size}" aria-hidden="true"></canvas>`}
      <div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    if (egg) drawEggArt(el.querySelector('canvas'), egg, 0, false);
    else if (art) drawArt(el.querySelector('canvas').getContext('2d'), art, 0, 0, 1, 1);
    toastQueue.push([el, kind === 'legend' ? 9000 : 4200]);
    pumpToasts();
  }
  // At most three pop-ups at once; the rest wait their turn (none is dropped, so earning several things at
  // once never hides the important one).
  const toastQueue = [];
  function pumpToasts() {
    while (toastBox.children.length < 3 && toastQueue.length) {
      const [el, ms] = toastQueue.shift();
      toastBox.appendChild(el);
      setTimeout(() => el.classList.add('leaving'), ms);
      setTimeout(() => { el.remove(); pumpToasts(); }, ms + 600);
    }
  }

  function glow() {   // the drawing lights up for a moment
    sys.classList.remove('glow');
    void sys.offsetWidth;   // restart the animation
    sys.classList.add('glow');
    setTimeout(() => sys.classList.remove('glow'), 2400);
  }

  function achieve(id) {
    if (progress.ach[id] || !ACH.has(id)) return;
    const rankBefore = rankIndex(), badgesBefore = earnedBadges();
    progress.ach[id] = today();
    saveProgress();
    const a = ACH.get(id);
    if (id !== 'star-gazer') toast(`ach tier-${a.tier}`, `${TIERS[a.tier].name} ACHIEVEMENT: ${a.title}`, a.how, null, trophyFor(a));
    fanfare(a.tier);
    afterAchievement(rankBefore, badgesBefore);
    refreshGallery();
  }

  function unlockEgg(id) {
    const egg = EGG.get(id);
    if (!egg || progress.eggs[egg.id]) return;   // found before: its view opening is answer enough, no pop-up
    progress.eggs[egg.id] = today();   // the key is the egg's own id (from EGGS), never the text that was searched
    saveProgress();
    glow();
    toast('egg', egg.toast, `${egg.name} found! See it in the ⚙ Galleria.`, egg);
    const found = Object.keys(progress.eggs);
    achieve('curious');
    if (found.filter(k => EGG.get(k).kind === 'craft' && k !== 'iss').length >= 5) achieve('mission-control');
    if (found.length === EGGS.length) achieve('grand-tour');
    for (const [set, ids] of Object.entries(EGG_SETS)) if (ids.every(k => progress.eggs[k])) achieve(set);
    const now = Date.now();
    session.unlocks = [...session.unlocks.filter(t => now - t < 60_000), now];
    if (session.unlocks.length >= 3) achieve('speedrun');
    refreshGallery();
  }

  // Which easter egg a search found (called by lookup() after it opened one).
  function eggForQuery(q) {
    if (dwarfFor(q)) return dwarfFor(q);
    if (moonEggFor(q)) return moonEggFor(q);
    if (HOME_QUERY.test(q)) return 'sun';
    if (ISS_QUERY.test(q)) return 'iss';
    if (KEPLER_QUERY.test(q)) return 'kepler';
    const craft = craftFocus(q);
    return craft ? craftEggId(craft) : null;
  }

  function systemOpened(s) {   // from select(): counts systems for the achievements
    const name = s[COL.name];
    starSeen(s);
    if (!progress.systems.includes(name)) {
      progress.systems.push(name);
      if (progress.systems.length > 200) progress.systems.shift();
      saveProgress();
    }
    const n = progress.systems.length;
    achieve('first-light');
    if (n >= 10) achieve('star-hopper');
    if (n >= 50) achieve('census');
    const hour = new Date().getHours();
    if (hour < 4) achieve('night');
    if (FAMOUS[name]) achieve(FAMOUS[name]);
    if (MOON_HOSTS.includes(name) && MOON_HOSTS.every(h => progress.systems.includes(h))) achieve('moon-hunter');
    dailyCheck(s);
    tourVisit(name);   // 49m-tours.js
    if (TAGS.twosuns && s[COL.tags] & TAGS.twosuns) {
      achieve('tatooine');
      if (twoSunCount() >= TWO_SUN_STARS.length) achieve('double-sunset');
    }
    if (s[COL.dist] != null && s[COL.dist] * LY_PER_PC > PYRAMID_LY) achieve('ancient');
    const sg = s[COL.sg];
    if (sg != null) {
      if (sg >= 0.9) achieve('believer');
      if (sg <= 0.1) achieve('skeptic');
      if (sg >= 0.4 && sg <= 0.6) achieve('coin');
    }
  }

  // How far along a counting achievement is: [done, needed], or null.
  function achProgress(a) {
    const craft = Object.keys(progress.eggs).filter(k => EGG.get(k)?.kind === 'craft' && k !== 'iss').length;
    const counts = {
      'star-hopper': [progress.systems.length, 10], census: [progress.systems.length, 50], 'mission-control': [craft, 5],
      'grand-tour': [EGGS.filter(e => progress.eggs[e.id]).length, EGGS.length], cartographer: [session.hops, 25],
      curator: [session.cards.size, 10], highlighter: [session.highlights.size, Object.keys(HIGHLIGHTS).length],
    };
    if (a.id === 'ten-expeditions') return [progress.expeditions.length, EXPEDITION_GOAL];
    if (a.id === 'double-sunset') return [twoSunCount(), TWO_SUN_STARS.length];
    if (a.id === 'star-gazer') return [gazeCount(), gazeTotal()];
    if (EGG_SETS[a.id]) return [EGG_SETS[a.id].filter(k => progress.eggs[k]).length, EGG_SETS[a.id].length];
    return counts[a.id] || null;
  }

  const TWO_SUN_STARS = TAGS.twosuns ? STARS.filter(s => s[COL.tags] & TAGS.twosuns) : [];
  const twoSunCount = () => TWO_SUN_STARS.filter(s => seenStars.has(starKey(s))).length;
  function tatooineFound() {   // searching "tatooine"
    toast('badge', "YES, IT'S REAL", 'Kepler-16 b circles two suns, like Tatooine. Kepler found it in 2011.', null, BADGES['TWO SUNS'].art);
  }

  // Small hooks from the rest of the page.
  function systemDetailShown(detail) {   // showSystem / showUnconfirmed, once the details are loaded
    if ((detail.nstars ?? 1) > 1) achieve('double');
    if (detail.planets.some(p => (p.teq ?? 0) >= 1500)) achieve('lava');
  }
  function noSignal() { if (++session.unknown >= 5) achieve('hollow'); }

  // ---- "so close": a failed search that is a letter or two off an easter egg's name (or Tatooine)
  const NEAR_NAMES = [...EGGS.flatMap(e => [[e.name, e.id], [e.query, e.id]]),
    ['James Webb', 'jwst'], ['Webb', 'jwst'], ['Voyager 1', 'voyager'], ['Voyager 2', 'voyager2'], ['Hubble', 'hubble'], ['Hail Mary', 'hailmary'], ['Opportunity', 'opportunity'], ['Spirit', 'spirit'], ['Zhurong', 'zhurong'], ['Lunokhod', 'lunokhod'], ['Yutu', 'yutu2'], ['Parker', 'parker'],
    ['Osiris Rex', 'apex'], ['Tatooine', null]];
  const nearForm = s => String(s).toLowerCase().replace(/[-_.]/g, ' ').replace(/^the /, '').trim();
  function editDistance(a, b) {   // Levenshtein, one row at a time
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length];
  }
  function nearMiss(query) {   // from lookup(), after NO SIGNAL
    const q = nearForm(query);
    if (q.length < 4) return;
    let best = null, bestD = Infinity;
    for (const [name, id] of NEAR_NAMES) {
      const n = nearForm(name);
      if (/\d/.test(q) && !/\d/.test(n)) continue;   // "kepler 1234" is a catalogue number, not a misspelt "kepler"
      const d = editDistance(q, n);
      if (d < bestD) { best = [name, id]; bestD = d; }
    }
    if (!best || bestD > (q.length >= 7 ? 2 : 1)) return;
    const [name, id] = best, found = id ? progress.eggs[id] : progress.ach.tatooine;
    // Already found: name it. Not found yet: only say it's close, so the hunt stays a hunt.
    if (found) toast('egg', 'DID YOU MEAN…', `${id ? EGG.get(id).name : name}? Check the spelling and search again.`, id ? EGG.get(id) : null);
    else toast('egg', 'SO CLOSE!', "That's a letter or two off something hidden here. Check the spelling and try again.");
    achieve('so-close');
  }
  function arrowHop() { if (++session.hops >= 25) achieve('cartographer'); }
  function highlightTried(key) {
    session.highlights.add(key);
    if (session.highlights.size >= Object.keys(HIGHLIGHTS).length) achieve('highlighter');
  }

  // ---- drawing an easter egg on a small canvas, in colour or as a silhouette with a "?"
  function drawEggArt(canvas, egg, t, silhouette) {
    const w = canvas.width, h = canvas.height;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d');
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    if (egg.kind === 'sun') {
      const r = Math.max(3, Math.floor(h / 6));
      for (const [k, orbit, art, size] of [[0, r + 6, 'mercury', 1], [1, r + 11, 'earth', 2], [2, r + 18, 'jupiter', 3]]) {
        const a = t * (0.9 - k * 0.3) + k * 2;
        solarPlanet(ctx, cx + orbit * Math.cos(a), cy + orbit * 0.42 * Math.sin(a), { art, size, noMoon: true }, -Math.cos(a), -Math.sin(a), t);
      }
      disc(ctx, cx, cy, r, '#ffd34d');
      disc(ctx, cx - 1, cy - 1, Math.max(1, r - 2), '#fff1b0');
    } else if (egg.kind === 'martian') {
      drawMartianBase(ctx, w, h, t, 0.75);
    } else if (egg.kind === 'dwarf') {
      dwarfBody(ctx, cx, cy, Math.floor(h / 3), DWARFS[egg.id], -0.8, -0.6, t * 2);
    } else if (egg.kind === 'moon') {
      moonEggBody(ctx, cx, cy, Math.floor(h / 3), egg.id);
    } else if (egg.kind === 'site') {
      drawLaunchSite(ctx, w, h, t, egg.site, false, silhouette);
    } else if (egg.kind === 'kepler') {
      const px = Math.max(1, Math.min(Math.floor((w - 4) / KEPLER_W), Math.floor((h - 4) / KEPLER_H)));
      keplerSprite(ctx, cx - Math.floor(KEPLER_W * px / 2), cy - Math.floor(KEPLER_H * px / 2), px, silhouette ? null : (t / 3) % 1);
    } else {
      const [sw, sh] = spriteSize(egg.art);
      const px = Math.max(1, Math.min(Math.floor((w - 4) / sw), Math.floor((h - 4) / sh)));
      const bob = REDUCED_MOTION || silhouette ? 0 : Math.round(Math.sin(t * 1.5));
      craftSprite(ctx, egg.art, cx - Math.floor(sw * px / 2), cy - Math.floor(sh * px / 2) + bob, px);
    }
    const out = canvas.getContext('2d');
    out.clearRect(0, 0, w, h);
    if (silhouette) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#1c2245';
      ctx.fillRect(0, 0, w, h);
      out.drawImage(off, 0, 0);
      const q = Math.max(1, Math.floor(h / 14));   // the question mark, scaled
      out.fillStyle = '#ffd34d';
      QUESTION.forEach((row, y) => [...row].forEach((bit, x) => {
        if (bit === '1') out.fillRect(cx - Math.floor(5 * q / 2) + x * q, cy - Math.floor(7 * q / 2) + y * q, q, q);
      }));
    } else {
      out.drawImage(off, 0, 0);
    }
  }

  // ---- the Galleria dialog
  const galleryDialog = document.getElementById('gallery');
  const panes = { eggs: document.getElementById('pane-eggs'), ach: document.getElementById('pane-ach'),
                  pred: document.getElementById('pane-pred'), log: document.getElementById('pane-log'), profile: document.getElementById('pane-profile'), sky: document.getElementById('pane-sky'), tours: document.getElementById('pane-tours'), journal: document.getElementById('pane-journal'),   // log: 49g-log.js (preview)
                  set: document.getElementById('pane-set') };
  let detailEgg = null, detailFrame = 0;
  const blanks = name => [...name].map(ch => (/[A-Za-z0-9]/.test(ch) ? '_' : ch === ' ' ? ' ' : ch)).join('');

  function renderEggs() {
    const found = EGGS.filter(e => progress.eggs[e.id]).length;
    if (detailEgg) return renderDetail(detailEgg);
    panes.eggs.innerHTML = `
      ${dailyCard()}
      <p class="gallery-progress"><b>${found} / ${EGGS.length}</b> FOUND
        <span class="bar" aria-hidden="true"><span></span></span></p>
      <p class="note">Each silhouette is a hidden easter egg. Read the clue, guess the name, then type it in the
        search bar. Found ones light up: open them to compare the pixel art with the real thing.</p>
      <ul class="egg-grid">${EGGS.map(e => {
        const got = Boolean(progress.eggs[e.id]);
        return `<li><button type="button" class="egg-card${got ? ' found' : ''}" data-egg="${esc(e.id)}"
            aria-label="${got ? esc(e.name) : 'Unknown easter egg'}: ${got ? 'found, open its story' : esc(e.clue)}">
          <canvas width="64" height="40" aria-hidden="true"></canvas>
          <span class="egg-name">${got ? esc(e.name) : esc(blanks(e.name))}</span>
          <span class="egg-clue">${got ? `★ ${esc(e.toast)}` : esc(e.clue)}</span></button></li>`;
      }).join('')}</ul>`;
    panes.eggs.querySelector('.bar span').style.width = `${Math.round(100 * found / EGGS.length)}%`;
    panes.eggs.querySelectorAll('.egg-card').forEach(b => {
      const egg = EGG.get(b.dataset.egg);
      drawEggArt(b.querySelector('canvas'), egg, 1, !progress.eggs[egg.id]);
      b.addEventListener('click', () => openEggCard(egg));
    });
  }

  function openEggCard(egg) {
    detailEgg = egg;
    dealEggFacts(egg.id);   // 48c-egg-facts.js: a fresh order of its fun facts each time the card opens
    if (progress.eggs[egg.id]) { session.cards.add(egg.id); if (session.cards.size >= 10) achieve('curator'); }
    renderDetail(egg);
  }
  // ◀ ▶ on the card's edges (and the arrow keys) step through every card, wrapping round, found or not.
  function stepEggCard(dir) {
    if (!detailEgg) return;
    openEggCard(EGGS[(EGGS.indexOf(detailEgg) + dir + EGGS.length) % EGGS.length]);
    panes.eggs.querySelector(dir > 0 ? '.egg-step.next' : '.egg-step.prev')?.focus();
  }

  function renderDetail(egg) {
    const got = Boolean(progress.eggs[egg.id]);
    const credit = egg.ref && window.STARMAP_GALLERY ? window.STARMAP_GALLERY[egg.ref] : null;
    const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;
    const real = !got ? ''
      : credit?.img ? `<figure class="morph">
          <canvas width="240" height="160" role="img" aria-label="${esc(credit.what)}"></canvas>
          <input type="range" min="0" max="100" value="0" step="1" aria-label="Slide from the real photo to the pixel art">
          <span class="morph-ends" aria-hidden="true"><span>PHOTO</span><span>PIXEL ART</span></span>
          <figcaption>THE REAL THING · ${esc(credit.what)} · ${link(credit.link, `credit: ${credit.credit}`)}</figcaption></figure>`
      : `<figure class="no-photo"><figcaption>THE REAL THING · ${credit
          ? `${esc(credit.what)}: the picture is credited to ESA, so it isn't copied here; ${link(credit.link, `see it (${credit.credit})`)}`
          : egg.kind === 'moon' ? `the pixel art is drawn from NASA's photo; ${link(egg.link, egg.linkLabel)}`
          : `no NASA photo; ${link(egg.link, egg.linkLabel || 'see ESA\'s mission page')}`}</figcaption></figure>`;
    const at = EGGS.indexOf(egg), nameOf = e => (progress.eggs[e.id] ? e.name : 'a hidden egg');
    const prev = EGGS[(at - 1 + EGGS.length) % EGGS.length], next = EGGS[(at + 1) % EGGS.length];
    panes.eggs.innerHTML = `
      <p class="egg-top"><button type="button" class="ghost back">◂ BACK</button>
        <span class="egg-count">CARD ${at + 1} / ${EGGS.length}</span></p>
      <div class="egg-nav">
      <button type="button" class="ghost egg-step prev" aria-label="Previous card: ${esc(nameOf(prev))}" title="Previous card (←)">◀</button>
      <div class="egg-body">
      <div class="egg-detail${got ? ' found' : ''}">
        <figure><canvas width="128" height="80" aria-hidden="true"></canvas>
          <figcaption>${got ? 'PIXEL ART' : 'NOT FOUND YET'}</figcaption></figure>
        ${real}
      </div>
      ${got && egg.id === 'sun' ? planetStrip() : ''}
      ${got && egg.refs ? refStrip(egg) : ''}
      ${got && egg.film ? `<p class="note">Film stills belong to the studio, so they aren't copied here: see ${link(egg.film[0], egg.film[1])}</p>` : ''}
      <h3 class="facts-title">${got ? esc(egg.name.toUpperCase()) : esc(blanks(egg.name))}</h3>
      ${got ? `<p class="egg-badge">★ ${esc(egg.toast)} · found ${esc(progress.eggs[egg.id])}</p><p>${esc(egg.story)}</p>
          <button type="button" class="show-me">SHOW ME</button>
          ${eggFactsHtml(egg)}`
        : `<p class="egg-clue big-clue">${esc(egg.clue)}</p>
          <p>Know it? Type its name in the search bar.</p><button type="button" class="guess">TAKE A GUESS</button>`}
      </div>
      <button type="button" class="ghost egg-step next" aria-label="Next card: ${esc(nameOf(next))}" title="Next card (→)">▶</button>
      </div>`;
    const canvas = panes.eggs.querySelector('.egg-detail canvas');
    cancelAnimationFrame(detailFrame);
    let last = 0;
    const step = now => {   // animate the found egg while its card is open (~15 fps)
      if (!galleryDialog.open || detailEgg !== egg) return;
      if (now - last > 66) { drawEggArt(canvas, egg, now / 1000, !got); last = now; }
      if (got && !REDUCED_MOTION) detailFrame = requestAnimationFrame(step);
    };
    drawEggArt(canvas, egg, 1, !got);
    const morph = panes.eggs.querySelector('.morph');
    if (morph) photoToPixels(morph, credit.img, egg);
    if (got && !REDUCED_MOTION) detailFrame = requestAnimationFrame(step);
    panes.eggs.querySelector('.back').addEventListener('click', () => { detailEgg = null; renderEggs(); });
    panes.eggs.querySelector('.egg-step.prev').addEventListener('click', () => stepEggCard(-1));
    panes.eggs.querySelector('.egg-step.next').addEventListener('click', () => stepEggCard(1));
    panes.eggs.querySelector('.show-me')?.addEventListener('click', () => {
      galleryDialog.close();
      input.value = egg.query;
      lookup(egg.query);
      sys.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    });
    panes.eggs.querySelector('.guess')?.addEventListener('click', () => {
      galleryDialog.close();
      input.value = '';
      input.focus();
    });
  }

  // Pixelation slider: drag from the real photo (0) to the pixel art (100). Up to 80 the photo is drawn
  // at lower and lower resolution (blocks of 1 to 16 pixels) with fewer and fewer colours; from 80 on it
  // fades into the sprite. The photo comes from this site, so the canvas may read its pixels.
  let morphHold = null;   // PHOTO FINISH redraws the Galleria; the card it was earned on keeps its slider at the end
  function photoToPixels(fig, src, egg) {
    const canvas = fig.querySelector('canvas'), slider = fig.querySelector('input');
    const ctx = canvas.getContext('2d'), photo = new Image();
    const small = document.createElement('canvas'), sctx2 = small.getContext('2d', { willReadFrequently: true });
    const sprite = document.createElement('canvas');
    const draw = () => {
      const v = Number(slider.value), W = canvas.width, H = canvas.height, k = W / 240;   // k: canvas pixels per shown pixel
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#070b1a';
      ctx.fillRect(0, 0, W, H);
      if (!photo.complete || !photo.naturalWidth) return;
      const f = Math.min(v, 80) / 80;
      const block = Math.max(1, Math.round((1 + f ** 1.6 * 15) * k));
      if (block === 1) ctx.drawImage(photo, 0, 0, W, H);
      else {
        small.width = Math.ceil(W / block); small.height = Math.ceil(H / block);
        sctx2.imageSmoothingEnabled = true;
        sctx2.drawImage(photo, 0, 0, small.width, small.height);
        const levels = Math.round(256 - f ** 0.7 * 250);   // 256 -> 6 shades per channel
        if (levels < 256) {
          const data = sctx2.getImageData(0, 0, small.width, small.height);
          const step = 255 / (levels - 1);
          for (let i = 0; i < data.data.length; i += 4) {
            for (let c = 0; c < 3; c++) data.data[i + c] = Math.round(Math.round(data.data[i + c] / step) * step);
          }
          sctx2.putImageData(data, 0, 0);
        }
        ctx.drawImage(small, 0, 0, small.width * block, small.height * block);
      }
      if (v > 80) {   // the last stretch: our sprite fades in over the blocks
        const a = (v - 80) / 20;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#070b1a';
        ctx.fillRect(0, 0, W, H);
        sprite.width = Math.floor(W / 3 / k); sprite.height = Math.floor(H / 3 / k);
        drawEggArt(sprite, egg, 1, false);
        ctx.drawImage(sprite, 0, 0, sprite.width * 3 * k, sprite.height * 3 * k);
        ctx.globalAlpha = 1;
      }
    };
    photo.addEventListener('load', () => {
      canvas.width = Math.max(240, photo.naturalWidth);   // the photo's own resolution, shown 240 wide (or less if tall)
      canvas.height = Math.round(canvas.width * photo.naturalHeight / photo.naturalWidth);
      draw();
    });
    photo.src = src;
    if (morphHold === egg.id) slider.value = slider.max;   // redrawn by the achievement below: stay on the pixel art
    slider.addEventListener('input', () => {
      draw();
      if (slider.value === slider.max) { morphHold = egg.id; achieve('photo-finish'); morphHold = null; }
    });
    draw();
  }

  // The Solar System's card: real photos of the Sun, the planets and the Moon (natural colour).
  const PHOTO_STRIP = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  function planetStrip() {
    const credits = window.STARMAP_GALLERY || {};
    const items = PHOTO_STRIP.filter(k => credits[k]?.img).map(k => `
      <li><a href="${esc(credits[k].link)}" target="_blank" rel="noopener noreferrer" title="${esc(credits[k].what)} · ${esc(credits[k].credit)}">
        <img src="${esc(credits[k].img)}" alt="${esc(credits[k].what)}" loading="lazy" width="64" height="64">
        <span>${esc(k.toUpperCase())}</span></a></li>`).join('');
    return items ? `<ul class="planet-strip" aria-label="Real photos of the Sun and planets">${items}</ul>
      <p class="note">Real photos in natural colour (NASA): hover or tap one for its source. Sizes not to scale.</p>` : '';
  }

  // More references for one easter egg (e.g. The Martian): NASA pictures shown as concept work beside the pixel art.
  function refStrip(egg) {
    const credits = window.STARMAP_GALLERY || {};
    const items = egg.refs.filter(([k]) => credits[k]?.img).map(([k, label]) => `
      <li><a href="${esc(credits[k].link)}" target="_blank" rel="noopener noreferrer" title="${esc(credits[k].what)} · ${esc(credits[k].credit)}">
        <img src="${esc(credits[k].img)}" alt="${esc(credits[k].what)}" loading="lazy" width="64" height="64">
        <span>${esc(label)}</span></a></li>`).join('');
    return items ? `<ul class="planet-strip" aria-label="References">${items}</ul>
      <p class="note">References used for the pixel art (NASA): hover or tap one for what it shows and its source.</p>` : '';
  }

  function renderAchievements() {
    const got = ACHIEVEMENTS.filter(a => progress.ach[a.id]).length;
    const i = rankIndex(), next = nextStage(), badges = earnedBadges();
    const groups = [...new Set(ACHIEVEMENTS.map(a => a.g))].filter(g => g !== 'THE FINAL MISSION');
    const isNew = a => progress.ach[a.id] && !progress.viewed.includes(a.id);
    const card = a => {
      const on = progress.ach[a.id], hidden = a.secret && !on, prog = !on && !hidden && achProgress(a);
      return `<li class="${on ? 'on' : ''} tier-${a.tier}" data-ach="${esc(a.id)}" role="button" tabindex="0"
        aria-label="${hidden ? 'Secret achievement' : esc(a.title)}: open its hologram">
        <canvas width="16" height="16" data-trophy="${on ? a.id : 'lock'}" aria-hidden="true"></canvas>
        <div><b>${hidden ? '???' : esc(a.title)}${isNew(a) ? ' <em class="new">NEW</em>' : ''}</b>
          <span>${hidden ? esc(secretHint(a) || 'A secret achievement. Keep exploring.') : esc(a.how)}</span>
          ${prog ? `<span class="ach-bar"><span data-w="${Math.round(100 * Math.min(1, prog[0] / prog[1]))}"></span></span>
            <span class="ach-progress">${fmt(Math.min(prog[0], prog[1]))} / ${fmt(prog[1])}</span>` : ''}
          <span class="ach-meta">${hidden ? '' : TIERS[a.tier].name}${on ? ` · earned ${esc(niceDate(on))}` : ''}${esc(levelText(a))}</span></div></li>`;
    };
    panes.ach.innerHTML = `
      <div class="rank-panel">
        <canvas class="rank-big" width="16" height="16" data-stage="${i}" aria-hidden="true"></canvas>
        <div><b>YOUR STAR: ${esc(rankName(i))}</b><span>${esc(STAGES[i].about)}</span>
          <span class="ach-progress">${got} / ${ACHIEVEMENTS.length} achievements${next ? ` · next: ${esc(next.stage.name)} in ${plural(next.left, 'more')}` : ''}</span>
          <ol class="ladder" aria-label="The life of your star">${STAGES.map((st, k) => `<li title="${esc(st.name)}: ${
            Number.isFinite(st.at) ? `${st.at} achievements` : 'TRUE STAR GAZER'}"><canvas width="16" height="16" data-stage="${k}" data-locked="${k > i ? 1 : 0}"></canvas></li>`).join('')}</ol></div>
      </div>
      <p><button type="button" class="ghost" id="share-card">DOWNLOAD MY EXPLORER CARD</button></p>
      <h3 class="facts-title">BADGES <span class="ach-count">${badges.length} / ${Object.keys(BADGES).length}</span></h3>
      <ul class="badge-shelf">${Object.entries(BADGES).map(([g, b]) => `<li class="${badges.includes(g) ? 'on' : ''}">
        <canvas width="16" height="16" data-badge="${esc(g)}" data-locked="${badges.includes(g) ? 0 : 1}" aria-hidden="true"></canvas>
        <b>${badges.includes(g) ? esc(b.name) : '? ? ?'}</b><span>complete ${esc(g.toLowerCase())}</span></li>`).join('')}</ul>
      ${gazeCard()}
      ${groups.map(g => {
        const list = ACHIEVEMENTS.filter(a => a.g === g);
        return `<h3 class="facts-title">${esc(g)} <span class="ach-count">${list.filter(a => progress.ach[a.id]).length} / ${list.length}</span></h3>
        <canvas class="constellation" width="160" height="46" data-constellation="${esc(g)}" aria-hidden="true"></canvas>
        <ul class="ach-list">${list.map(card).join('')}</ul>`;
      }).join('')}`;
    panes.ach.querySelectorAll('[data-w]').forEach(el => { el.style.width = `${el.dataset.w}%`; });
    paintRankArt(panes.ach);
    panes.ach.querySelector('#share-card').addEventListener('click', shareCard);
    panes.ach.querySelectorAll('li[data-ach]').forEach(li => {
      li.addEventListener('click', () => openHologram(li.dataset.ach));
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openHologram(li.dataset.ach); } });
    });
    startAchievementsAnimation();
    const earned = ACHIEVEMENTS.filter(a => progress.ach[a.id]).map(a => a.id);
    if (earned.some(id => !progress.viewed.includes(id))) { progress.viewed = earned; saveProgress(); }
  }

  function refreshGallery() {
    if (!galleryDialog.open) return;
    if (!panes.eggs.hidden) renderEggs();
    if (!panes.ach.hidden) renderAchievements();
  }

  // Settings: is progress being kept, and a backup file to download or load.
  const storageNote = document.getElementById('set-storage');
  async function renderSettings() {
    if (newerSave) {
      storageNote.textContent = '⚠ A newer version of the star map saved your progress in this browser. Reload the ' +
        'page to update it: until then, nothing from this visit is saved, so your progress stays as it was.';
      return;
    }
    if (!storageOK) {
      storageNote.textContent = '⚠ This browser isn\'t saving your progress (a private window, or site data is ' +
        'blocked). It will be lost when you close the page: download it below to keep it.';
      return;
    }
    document.getElementById('set-final').hidden = !progress.ach['star-gazer'];
    document.getElementById('set-final-emblem').value = progress.finalEmblem;
    const note = kept => `✓ Saved in this browser: updates to the site keep it.${kept} It's only lost if this ` +
      'site\'s data is cleared, in a private window, or on another browser or device: keep an Explorer Archive for those.';
    storageNote.textContent = note('');   // right away; the browser's answer below only adds to it
    try { if (await navigator.storage?.persisted?.()) storageNote.textContent = note(' Protected from automatic clean-up.'); } catch { /* older browser */ }
  }
  // The Explorer Archive (docs/plans/EXPLORER_JOURNEY.md A2): one file for a backup, a move to another browser and,
  // later, the cloud copy. It is the saved progress itself (what mergeProgress reads back), plus a summary and the
  // Captain's Log for people reading the file; loading ignores those two, since they are rebuilt from the rest.
  function explorerArchive() {
    return { app: 'kepler-star-map', kind: 'explorer-archive', saveFormat: SAVE_FORMAT, gameVersion: VERSION,
             exportedAt: new Date().toISOString(),
             summary: { achievements: `${Object.keys(progress.ach).filter(id => ACH.has(id)).length} / ${ACHIEVEMENTS.length}`,
                        easterEggs: `${Object.keys(progress.eggs).filter(id => EGG.has(id)).length} / ${EGGS.length}`,
                        calls: Object.keys(progress.calls).length, systemsOpened: progress.systems.length },
             ...progress,
             log: logEntries().map(e => [e.date, e.kind, e.title]) };
  }
  document.getElementById('set-export').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(explorerArchive(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = `kepler-explorer-archive-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    try { navigator.storage?.persist?.(); } catch { /* best effort: ask the browser to keep our data */ }
  });
  const importInput = document.getElementById('set-import-file');
  document.getElementById('set-import').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0];
    importInput.value = '';
    if (!file) return;
    let ok = false, newer = false;
    try {
      const saved = file.size < 500_000 ? JSON.parse(await file.text()) : null;   // an archive, or an older backup file
      newer = saveFormatOf(saved) > SAVE_FORMAT;
      ok = !newer && mergeProgress(upgradeSave(saved));
    } catch { ok = false; }
    if (ok) { syncSeen(); saveProgress(); renderHeaderRank(); }
    resetNote.textContent = ok ? 'Explorer Archive loaded and merged with what you had.'
      : newer ? 'That file comes from a newer version of the star map: reload the page to update it, then load the file again.'
      : 'That file isn\'t an Explorer Archive (or an older star map progress file).';
  });

  function showTab(name) {
    for (const [key, pane] of Object.entries(panes)) {
      const tab = document.getElementById(`tab-${key}`);
      tab.setAttribute('aria-selected', String(key === name));
      tab.tabIndex = key === name ? 0 : -1;
      pane.hidden = key !== name;
    }
    if (name === 'eggs') renderEggs();
    if (name === 'ach') renderAchievements();
    if (name === 'set') renderSettings();
    if (name === 'pred') renderPredictions();
    if (name === 'log') renderLog();
    if (name === 'profile') renderProfile();   // 49h-profile.js (preview)
    if (name === 'sky') renderNightSky();   // 49i-night-sky.js
    if (name === 'tours') renderTours();   // 49m-tours.js
    if (name === 'journal') renderJournal();   // 49n-journal.js
  }
  const tabs = [...document.querySelectorAll('#gallery [role="tab"]')];
  tabs.forEach(tab => {
    tab.addEventListener('click', () => showTab(tab.id.slice(4)));
    tab.addEventListener('keydown', e => {   // arrow keys move between tabs
      const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!dir) return;
      const shown = tabs.filter(t => !t.hidden), at = shown.indexOf(tab);   // a preview tab may be hidden
      const next = shown[(at + dir + shown.length) % shown.length];
      next.focus();
      showTab(next.id.slice(4));
    });
  });
  document.getElementById('open-gallery').addEventListener('click', () => {
    detailEgg = null;
    galleryDialog.showModal();
    showTab('eggs');
  });
  document.getElementById('gallery-close').addEventListener('click', () => galleryDialog.close());
  galleryDialog.addEventListener('click', e => { if (e.target === galleryDialog) galleryDialog.close(); });   // click outside
  galleryDialog.addEventListener('close', () => cancelAnimationFrame(detailFrame));
  galleryDialog.addEventListener('keydown', e => {
    if (!detailEgg || panes.eggs.hidden || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest('input, select, textarea, [role="tab"]')) return;
    e.preventDefault();
    stepEggCard(e.key === 'ArrowRight' ? 1 : -1);
  });

  const soundSetting = document.getElementById('set-sound');
  soundSetting.checked = progress.sound;
  soundSetting.addEventListener('change', () => { progress.sound = soundSetting.checked; progress.soundChoice = true; saveProgress(); if (progress.sound) fanfare('rare'); });
  const clickSetting = document.getElementById('set-clicks');
  clickSetting.checked = progress.clicks;
  clickSetting.addEventListener('change', () => { progress.clicks = clickSetting.checked; saveProgress(); });
  const toastSetting = document.getElementById('set-toasts');
  toastSetting.checked = progress.toasts;
  toastSetting.addEventListener('change', () => { progress.toasts = toastSetting.checked; saveProgress(); });
  const resetButton = document.getElementById('set-reset'), resetNote = document.getElementById('set-reset-note');
  resetButton.addEventListener('click', () => {
    if (resetButton.dataset.armed !== '1') {   // ask twice
      resetButton.dataset.armed = '1';
      resetButton.textContent = 'SURE? CLICK AGAIN';
      resetNote.textContent = 'This forgets every easter egg, achievement and prediction in this browser (download a backup first?).';
      return;
    }
    const finished = Boolean(progress.ach['star-gazer']) || progress.whiteHole;
    Object.assign(progress, { eggs: {}, ach: {}, systems: [], seen: '', viewed: [], whiteHole: finished, calls: {}, notified: [],
                              showcase: [], levels: {}, daily: { last: '', streak: 0 }, moons: [] });
    syncSeen();
    saveProgress();
    renderHeaderRank();
    resetButton.dataset.armed = '';
    resetButton.textContent = 'RESET PROGRESS';
    resetNote.textContent = 'Progress reset. Happy hunting!';
  });

  // Anniversaries: visiting on Kepler's launch day or the day it was switched off (after the page has loaded).
  queueMicrotask(() => {
    const d = new Date();
    if (d.getMonth() === 2 && d.getDate() === 7) achieve('launch-day');
    if (d.getMonth() === 10 && d.getDate() === 15) achieve('goodnight');
  });
  document.getElementById('set-final-emblem').addEventListener('change', e => {
    progress.finalEmblem = e.target.value === 'white-dwarf' ? 'white-dwarf' : 'black-hole';
    saveProgress();
    renderHeaderRank();
  });
  info.addEventListener('click', e => { if (e.target.closest('a[href*="aladin"]')) achieve('sky'); });

  // ---------------------------------------------------------------- predictions: call it before NASA does
  // On any candidate's case file a visitor can call it, PLANET or NOT A PLANET. When NASA later confirms it
  // or rules it a false positive (data/resolutions.js, recorded by each monthly export with the date it was
  // first seen), the call is scored, but only if NASA ruled after the call was made. Calls are kept in this
  // browser with the rest of the progress (and in the backup file). docs/plans/done/TATOOINE_AND_PROPHET.md
  const RULINGS = window.STARMAP_RESOLUTIONS || { since: null, resolved: {} };
  const KOI_ID = /^K\d{5}\.\d{2}$/;

  function callOutcome(koi) {   // 'waiting' | 'early' (NASA ruled before the call) | 'right' | 'wrong'
    const c = progress.calls[koi], r = RULINGS.resolved[koi];
    if (!c || !r) return { state: 'waiting' };
    const planet = r[0] === 'confirmed';
    if (!(r[1] > c[1])) return { state: 'early', ruling: r[0], date: r[1] };
    return { state: (c[0] === 'planet') === planet ? 'right' : 'wrong', ruling: r[0], date: r[1],
             sgRight: c[2] ? (c[2] === 'planet') === planet : null, cgRight: c[4] ? (c[4] === 'planet') === planet : null };
  }

  const CALL_WORD = { planet: 'PLANET', not: 'NOT A PLANET' };
  const OUTCOME_WORD = { waiting: 'waiting for NASA', early: 'NASA had already ruled', right: '✔ NASA agrees!', wrong: '✖ NASA ruled otherwise' };

  // The "YOUR CALL" line on a candidate's case file (30-info.js).
  function callMarkup(p, system) {
    if (p.status !== 'candidate' || !KOI_ID.test(p.koi)) return '';
    const c = progress.calls[p.koi];
    if (c) {
      return `<br><span class="call made">YOUR CALL: <b>${CALL_WORD[c[0]]}</b> · ${esc(niceDate(c[1]))} · ${OUTCOME_WORD[callOutcome(p.koi).state]}</span>`;
    }
    const sg = p.sg_planet === true ? 'planet' : p.sg_planet === false ? 'not' : '';
    const cg = p.cg == null ? '' : p.cg >= COLOSSUS_THRESHOLD ? 'planet' : 'not';   // Colossus scores giants only
    return `<br><span class="call" data-koi="${esc(p.koi)}" data-system="${esc(system)}" data-sg="${sg}" data-cg="${cg}">YOUR CALL:
      <button type="button" class="ghost" data-call="planet">PLANET</button>
      <button type="button" class="ghost" data-call="not">NOT A PLANET</button></span>`;
  }
  // A compact call cell for the next-planets table (row: export_starmap.py leaderboard).
  function callCell(row) {
    if (!KOI_ID.test(row.planet)) return '';
    const c = progress.calls[row.planet];
    if (c) return `<span class="call made"><b>${CALL_WORD[c[0]]}</b></span>`;
    const sg = row.sg == null ? '' : row.sg >= SG_THRESHOLD ? 'planet' : 'not';
    return `<span class="call" data-koi="${esc(row.planet)}" data-system="${esc(row.system)}" data-sg="${sg}">
      <button type="button" class="ghost" data-call="planet">PLANET</button>
      <button type="button" class="ghost" data-call="not">NOT</button></span>`;
  }

  function wireCalls(root) {
    root.querySelectorAll('.call[data-koi] button[data-call]').forEach(b => b.addEventListener('click', () => {
      const span = b.closest('.call'), koi = span.dataset.koi;
      progress.calls[koi] = [b.dataset.call, today(), span.dataset.sg, span.dataset.system, span.dataset.cg || ''];
      saveProgress();
      span.outerHTML = `<span class="call made">YOUR CALL: <b>${CALL_WORD[b.dataset.call]}</b> · saved · waiting for NASA
        (see ⚙ → PREDICTIONS)</span>`;
      checkPredictions();
    }));
  }

  function predictionStats() {
    const s = { calls: 0, waiting: 0, early: 0, right: 0, wrong: 0, sgRight: 0, sgWrong: 0, cassandra: 0, contrarian: 0, patience: 0,
                sgAsked: 0, sgAgreed: 0, cgAsked: 0, cgAgreed: 0, cgRight: 0, cgWrong: 0, waitDays: 0 };
    for (const [koi, c] of Object.entries(progress.calls)) {
      s.calls++;
      if (c[2]) { s.sgAsked++; if (c[2] === c[0]) s.sgAgreed++; }   // agreement: on every call, settled or not
      if (c[4]) { s.cgAsked++; if (c[4] === c[0]) s.cgAgreed++; }
      const o = callOutcome(koi);
      s[o.state]++;
      if (o.state !== 'right' && o.state !== 'wrong') continue;
      s.waitDays += Math.max(0, Math.round((Date.parse(o.date) - Date.parse(c[1])) / 86_400_000));
      if (o.sgRight === true) s.sgRight++;
      if (o.sgRight === false) s.sgWrong++;
      if (o.cgRight === true) s.cgRight++;
      if (o.cgRight === false) s.cgWrong++;
      if (o.state === 'right' && o.sgRight === false) s.contrarian++;
      if (o.state === 'right' && c[0] === 'not' && c[2] === 'planet') s.cassandra++;
      if ((Date.parse(o.date) - Date.parse(c[1])) / 86_400_000 >= 365) s.patience++;
    }
    return s;
  }
  function checkPredictions() {   // achievements, and a pop-up for each call NASA has settled since last time
    const s = predictionStats();
    if (s.calls >= 1) achieve('first-call');
    if (s.right >= 1) achieve('prophet');
    if (s.right >= 5) achieve('seer');
    if (s.cassandra >= 1) achieve('cassandra');
    if (s.contrarian >= 3) achieve('contrarian');
    if (s.patience >= 1) achieve('patience');
    for (const koi of Object.keys(progress.calls)) {
      const o = callOutcome(koi);
      if ((o.state === 'right' || o.state === 'wrong') && !progress.notified.includes(koi)) {
        progress.notified.push(koi);
        saveProgress();
        toast('rank', 'NASA RULED', `${koi} is ${o.ruling === 'confirmed' ? 'a planet' : 'not a planet'}: ${
          o.state === 'right' ? 'you called it!' : 'not this time.'}`, null, BADGES.PREDICTIONS.art);
      }
    }
  }

  function renderPredictions() {
    const pane = document.getElementById('pane-pred'), s = predictionStats();
    const rows = Object.entries(progress.calls).sort((a, b) => b[1][1].localeCompare(a[1][1])).map(([koi, c]) => {
      const o = callOutcome(koi), r = RULINGS.resolved[koi];
      return `<tr class="${o.state}"><td>${esc(koi)}</td>
        <td><button type="button" class="linkish" data-name="${esc(c[3])}">${esc(c[3])}</button></td>
        <td>${CALL_WORD[c[0]]}</td><td>${esc(niceDate(c[1]))}</td><td>${c[2] ? CALL_WORD[c[2]] : '-'}</td>
        <td>${r ? `${esc(r[0])} · ${esc(niceDate(r[1]))}` : 'waiting'}</td>
        <td>${o.state === 'right' ? '✔' : o.state === 'wrong' ? '✖' : o.state === 'early' ? '(too late)' : ''}</td></tr>`;
    }).join('');
    const settled = s.right + s.wrong;
    const tile = (value, label, cls = '') => `<div class="dash-tile${cls}"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
    const ratio = (a, b) => (b ? `${a} / ${b}` : '-');
    const dashboard = s.calls ? `<div class="dash" aria-label="Your prediction record">
        ${tile(String(s.calls), 'CALLS MADE')}
        ${tile(String(s.right), 'CORRECT', ' right')}
        ${tile(String(s.wrong), 'WRONG', ' wrong')}
        ${tile(String(s.waiting), 'WAITING FOR NASA')}
        ${tile(settled ? `${Math.round(s.waitDays / settled)} d` : '-', 'AVERAGE WAIT')}
        ${tile(ratio(s.sgAgreed, s.sgAsked), 'AGREED WITH STAR GAZER')}
        ${tile(ratio(s.cgAgreed, s.cgAsked), 'AGREED WITH COLOSSUS (GIANTS)')}
        ${tile(ratio(s.sgRight, s.sgRight + s.sgWrong), 'STAR GAZER RIGHT')}
        ${s.cgRight + s.cgWrong ? tile(ratio(s.cgRight, s.cgRight + s.cgWrong), 'COLOSSUS RIGHT') : ''}
      </div>` : '';
    pane.innerHTML = `
      <p>Call a candidate before NASA does: open a system with candidates (try 🏆 next planets) and choose
         <b>PLANET</b> or <b>NOT A PLANET</b> in its case files. When NASA confirms it or rules it a false positive,
         your call is scored here. It's a slow game: NASA settles a few Kepler candidates at a time.</p>
      ${dashboard || '<p class="gallery-progress"><b>0</b> CALLS</p>'}
      ${settled ? `<p>You vs Star Gazer on the same settled calls: you <b>${s.right}/${settled}</b>, Star Gazer
        <b>${s.sgRight}/${s.sgRight + s.sgWrong}</b>.</p>` : ''}
      ${rows ? `<div class="table-wrap"><table>
        <thead><tr><th>Candidate</th><th>System</th><th>Your call</th><th>Called</th><th>Star Gazer</th><th>NASA</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table></div>` : '<p class="status">No calls yet.</p>'}
      <p class="note">NASA's rulings are recorded by the site's monthly data refresh${RULINGS.since ? ` (since ${esc(niceDate(RULINGS.since))})` : ''},
        dated when they were first seen. A call counts only if NASA ruled after you made it. Calls are saved in this
        browser (keep a backup under SETTINGS).</p>`;
    pane.querySelectorAll('button[data-name]').forEach(b => b.addEventListener('click', () => {
      const star = byName.get(b.dataset.name.toLowerCase());
      if (star) { galleryDialog.close(); choose(star); }
    }));
  }

  queueMicrotask(checkPredictions);

  // ---------------------------------------------------------------- Galleria: fun facts and why each egg is here
  // Shown on a found easter egg's card (48-gallery.js renderDetail), under its story: a few fun facts, and what
  // inspired putting it in the game. Hidden until found, so nothing is spoiled. Every egg needs an entry
  // (tests/test_web_data.py checks).
  const EGG_FACTS = {
    sun: {
      fun: ['The Sun holds 99.8% of all the mass in the Solar System.',
            'Sunlight takes about 8 minutes 20 seconds to reach Earth, so you always see the Sun as it was a few minutes ago.',
            'About 1.3 million Earths would fit inside the Sun.'],
      why: 'Every map needs a "you are here". Kepler stared at one patch of sky for four years and never once looked back at home, so the Solar System had to be hidden somewhere on the map.',
    },
    pluto: {
      fun: ['Pluto has not finished a single orbit since it was found: a Plutonian year lasts 248 Earth years.',
            'It was named by Venetia Burney, an 11-year-old in Oxford, in 1930.',
            'Its moon Charon is half Pluto\'s width, so the two circle a point in the space between them.'],
      why: 'The most famous demotion in astronomy. Any space fan has an opinion on whether Pluto is a planet, and New Horizons finally showed us what it looks like.',
    },
    ceres: {
      fun: ['Ceres holds about a quarter of all the mass in the asteroid belt.',
            'Dawn was the first spacecraft to orbit two different worlds beyond Earth: Vesta, then Ceres.',
            'Ahuna Mons, a lone mountain about 4 km tall, is thought to be an ice volcano.'],
      why: 'The first asteroid ever found, and the only one that has been called a planet, an asteroid and a dwarf planet. A good riddle for a clue.',
    },
    haumea: {
      fun: ['A day on Haumea lasts just 3.9 hours, one of the fastest spins of any big object in the Solar System.',
            'Its surface is coated in crystalline water ice.',
            'A family of icy pieces shares its orbit: fragments of an ancient collision.'],
      why: 'The strangest shape of the five dwarf planets: an egg, which felt right for an easter egg.',
    },
    makemake: {
      fun: ['Makemake is one of the brightest objects in the Kuiper Belt, after Pluto.',
            'Its surface sits at about -240 °C.',
            'Its small dark moon had the nickname MK2 before it was studied.'],
      why: 'Found just after Easter 2005, so it is quite literally an Easter discovery. It completes the five dwarf planets for DWARF KING.',
    },
    eris: {
      fun: ['Eris takes about 557 years to go once round the Sun.',
            'It is one of the most reflective worlds known, as bright as fresh snow.',
            'Before it had an official name, its discoverers nicknamed it "Xena".'],
      why: 'The world that changed the definition of a planet. Without Eris, Pluto might still be the ninth planet.',
    },
    moon: {
      fun: ['In full Sun its surface reaches about 127 °C; in darkness it falls to about -173 °C.',
            'Craters at its poles that never see sunlight hold ice.',
            'It always turns the same face to Earth, so nobody saw its far side until a spacecraft went round it in 1959.'],
      why: 'The only world beyond Earth that people have walked on, and the first moon on the map to get its own page.',
    },
    io: {
      fun: ['Io can build up 400,000 volts across itself and carry an electric current of 3 million amperes.',
            "Jupiter's magnetic field strips about a tonne of Io's material away every second.",
            'Lava keeps filling its craters, so its surface is always being renewed.'],
      why: 'Moons are often pictured as quiet grey rocks. The most volcanic world we know is one.',
    },
    europa: {
      fun: ['Its icy surface reflects 5.5 times as much sunlight as our Moon.',
            'It goes round Jupiter every 3.5 days and always shows Jupiter the same face.',
            'It has surprisingly few large craters, tall cliffs or mountains: its surface is young.'],
      why: 'One of the best places in the Solar System to look for life beyond Earth, and the reason a whole spacecraft, Europa Clipper, was built.',
    },
    ganymede: {
      fun: ['It has three main layers: an iron core, a shell of rock, and a thick shell of mostly ice.',
            'Its ground comes in two kinds: bright ridged and grooved land, and older, darker terrain.',
            'Its ocean is thought to hold more water than all the water on Earth\'s surface.'],
      why: 'The giant among moons, bigger than a planet. JUICE, the European mission, is to end its journey in orbit around it.',
    },
    callisto: {
      fun: ['It takes about 16.7 days to go once round Jupiter.',
            'Its thin exosphere holds oxygen and hydrogen.',
            'It is the farthest of the four moons Galileo found, and the least affected by Jupiter\'s tides.'],
      why: 'A world that has barely changed in four billion years: its craters are a record of the early Solar System.',
    },
    mimas: {
      fun: ['Its size is about 207 x 197 x 191 km: not quite a ball.',
            'It is frozen solid, a puzzle, since it should be heated by Saturn\'s tides more than Enceladus, which has an ocean.',
            'It orbits about 186,000 km from Saturn.'],
      why: 'The smallest of the round moons on the map, and one of the best-known faces in the Solar System.',
    },
    enceladus: {
      fun: ['It is the most reflective body in the Solar System.',
            'Because it reflects so much sunlight, its surface is about -201 °C.',
            'It goes round Saturn every 32.9 hours, inside the densest part of the E ring, which its jets feed.'],
      why: 'The Cassini spacecraft flew through its jets and sampled an ocean on another world without ever landing.',
    },
    tethys: {
      fun: ['It orbits 295,000 km from Saturn and goes round in 45.3 hours.',
            'Ithaca Chasma is named after the island Odysseus ruled, to match Odysseus crater.',
            'Two small moons, Telesto and Calypso, share its orbit.'],
      why: 'A moon made almost entirely of ice: lighter than water, it would float.',
    },
    dione: {
      fun: ['Its mean radius is 562 km.',
            "Fine ice dust, as fine as smoke, from Saturn's E ring keeps falling on it.",
            'Helene and Polydeuces stay 60 degrees ahead of it and behind it, held there by gravity.'],
      why: 'A quiet moon with company: it keeps two small moons in step, the way Jupiter keeps the Trojan asteroids that Lucy is visiting.',
    },
    rhea: {
      fun: ['The oxygen at its surface is about 5 trillion times thinner than the air on Earth.',
            'It is three quarters ice and one quarter rock.',
            'It is a small, cold, airless world, very like Dione and Tethys.'],
      why: 'In 2010 Cassini breathed in the thin air of another world: the first time a spacecraft caught oxygen in an atmosphere beyond Earth.',
    },
    titan: {
      fun: ['It is so cold, about -179 °C, that water ice plays the part of rock.',
            'In January 2005 the Huygens probe landed on it: the farthest landing ever made.',
            'Vast fields of dark dunes stretch across its equator.'],
      why: 'The only world besides Earth with liquid on its surface, raining down and filling seas. It just isn\'t water.',
    },
    iapetus: {
      fun: ['It turns very slowly: one day lasts longer than 79 Earth days.',
            'Its orbit is far out and tilted, so it is the only big moon with a good view of Saturn\'s rings.',
            'Its dark side is called Cassini Regio, after the astronomer who found it.'],
      why: 'A moon with two faces, a puzzle since the day it was found, and the last of Saturn\'s seven round moons.',
    },
    miranda: {
      fun: ["Its giant fault canyons are as much as 12 times as deep as the Grand Canyon.",
            'It is named after the daughter of Prospero in The Tempest.',
            'One idea is that it was smashed apart in a collision and the pieces came back together.'],
      why: 'One of the strangest landscapes in the Solar System, seen only once, in a few hours of Voyager 2\'s flyby.',
    },
    ariel: {
      fun: ['Carbon dioxide has been found on its surface.',
            'Its surface heats and cools quickly with sunlight, a sign that it is porous.',
            "Its name comes from both Shakespeare's The Tempest and Pope's poem The Rape of the Lock."],
      why: 'Uranus is tipped on its side, so Voyager 2 could only see the southern halves of its moons: even its best picture of Ariel is half in shadow.',
    },
    umbriel: {
      fun: ['It reflects about as much light as the highlands of our Moon.',
            'It is about 1,200 km across.',
            'It is named after a gloomy spirit in Alexander Pope\'s poem The Rape of the Lock.'],
      why: 'A dark moon with a bright ring on it, and a mystery no spacecraft has gone back to solve.',
    },
    titania: {
      fun: ['Its neutral grey colour is typical of Uranus\'s big moons.',
            'Frost may line the valley walls that face the Sun.',
            'Herschel found it and Oberon on the same night in 1787.'],
      why: 'The largest of the moons named after Shakespeare\'s characters, and a queen to go with Oberon, her king.',
    },
    oberon: {
      fun: ['Like all of Uranus\'s large moons, it is roughly half ice and half rock.',
            'It is heavily cratered, like Umbriel.',
            'John Herschel, William\'s son, gave it its name.'],
      why: 'The fairy king, the farthest of Uranus\'s five, and the last of them on the map.',
    },
    triton: {
      fun: ['It is about -235 °C at the surface, one of the coldest places known in the Solar System.',
            'Its frost reflects about 70 percent of the sunlight that reaches it.',
            'Triton, Io and Venus are the only places besides Earth known to be volcanically active now.'],
      why: 'A captured world from the Kuiper Belt, a cousin of Pluto, orbiting a planet the wrong way round.',
    },
    charon: {
      fun: ['It goes round Pluto every 6.4 days, as long as a day on Pluto, so it never rises or sets in Pluto\'s sky.',
            'It is about 1,214 km across, half Pluto\'s width.',
            "Christy chose the name partly because it begins like his wife's, Charlene."],
      why: "Pluto's partner, the last of the 19 round moons, and the reason Pluto and Charon are called a double.",
    },
    martian: {
      fun: ['Andy Weir first posted The Martian free on his website, one chapter at a time, before it became a book and a film.',
            'The dust storm that strands the hero could not really topple a rocket: Mars\'s air is too thin. Weir has said it was the one thing he changed on purpose.',
            'NASA scientists helped the 2015 film get the science right, working with the filmmakers as consultants.'],
      why: 'A nod to a story that made real Mars science popular: growing food is one of the hardest problems for a crew on Mars, and NASA really studies it.',
    },
    kepler: {
      fun: ['Kepler\'s camera had 42 light sensors and 95 megapixels, the biggest NASA had sent to space at the time.',
            'It found more than 2,600 confirmed planets, and many more candidates are still being checked.',
            'It is named after Johannes Kepler, who worked out the laws of planetary motion in the early 1600s.'],
      why: 'This whole map is Kepler\'s view of the sky. Every pixel is a star it watched, so the telescope itself had to be hidden in it.',
    },
    iss: {
      fun: ['The station travels at about 28,000 km/h and goes round the Earth every 90 minutes.',
            'It is about as long as a football field, 109 metres end to end.',
            'You can see it from your back yard: it looks like a bright, steady star gliding across the sky.'],
      why: 'The one place in space where people live, and the only Earth-orbit spacecraft in the game. You can go outside and find it for real.',
    },
    hailmary: {
      fun: ['Tau Ceti is one of the closest single Sun-like stars, so it has starred in science fiction for decades.',
            'In 1960 Frank Drake pointed a radio telescope at Tau Ceti in the first modern search for alien signals, Project Ozma.',
            'Its four planet candidates were found from the star\'s tiny back-and-forth wobble, not from transits like Kepler\'s.'],
      why: 'A nod to the story by the author of The Martian: in it, stars dim because something eats their light, and catching stars dimming is exactly how Kepler found its planets. The ship hides as a glint near Tau Ceti until you name it.',
    },
    hubble: {
      fun: ['Hubble is about the size of a school bus: 13.2 metres long.',
            'Its Deep Field picture of 1995 aimed at a dark speck of sky and found about 3,000 galaxies.',
            'It was the only telescope ever serviced by astronauts in orbit: five shuttle missions between 1993 and 2009.'],
      why: 'The most famous telescope ever built, and Kepler\'s elder cousin in space. Searching for it found nothing until a player asked, so here it is, beside the space station: the two Earth-orbit exceptions.',
    },
    voyager: {
      fun: ['Voyager 1\'s computers have about 70 kilobytes of memory, less than one photo on a phone.',
            'Its radio sends with about 22 watts, roughly a fridge light bulb, from more than 24 billion km away.',
            'The Golden Record has greetings in 55 languages, whale songs and music from Bach to Chuck Berry.'],
      why: 'The farthest thing humans have ever made, and the spacecraft that took the Pale Blue Dot. It had to be in a game about looking out into space.',
    },
    voyager2: {
      fun: ['Voyager 2 launched 16 days before Voyager 1; the numbers follow which one reached Jupiter first.',
            'The line-up of the outer planets it used happens only about once every 175 years.',
            'In 2023 a wrong command tipped its antenna 2 degrees away from Earth; engineers "shouted" a fix across 19 billion km and it worked.'],
      why: 'Still the only visitor Uranus and Neptune have ever had. It deserved its own card, separate from its twin.',
    },
    newHorizons: {
      fun: ['It passed the Moon\'s orbit about 9 hours after launch; Apollo crews took three days.',
            'It carries two US state quarters and some of the ashes of Clyde Tombaugh, who found Pluto.',
            'Sending home all its Pluto data took about 15 months, the radio link is that slow.'],
      why: 'It finished the story Pluto started: the first close look at the planet that was demoted the year New Horizons launched.',
    },
    jwst: {
      fun: ['Its mirror is coated in gold, but only about 48 grams of it, about the weight of a golf ball.',
            'Between the sunny side of its sunshield and the shaded side there is a difference of about 300 °C.',
            'It had to fold up like origami to fit inside its rocket, then unfold in space.'],
      why: 'Webb reads the air of exoplanets, many of them found by Kepler and TESS. It is the next chapter of the story this map tells.',
    },
    euclid: {
      fun: ['Its main camera has about 600 megapixels.',
            'It is named after Euclid of Alexandria, who wrote the most famous geometry book in history, around 300 BC.',
            'It measures how dark matter bends the light of billions of galaxies.'],
      why: 'It shares Sun-Earth L2 with Webb, so the two make a set (L2 NEIGHBOURS). It looks at the biggest picture of all: the shape of the universe.',
    },
    soho: {
      fun: ['In 1998 SOHO was lost for months and then found and saved by engineers, against the odds.',
            'It found its 5,000th comet in 2024.',
            'Most of those comets were spotted by volunteers looking at its pictures online.'],
      why: 'A spacecraft planned for two years that is still working after decades, and a comet hunter by accident. It fits a game about catching comets.',
    },
    parker: {
      fun: ['At its fastest it could fly from New York to Tokyo in under a minute.',
            'Its heat shield faces well over 1,000 °C while the instruments behind it stay near room temperature.',
            'It carries a memory card with the names of more than 1.1 million people.'],
      why: 'The spacecraft that "touched the Sun": the closest any human-made object has ever been to a star.',
    },
    solarOrbiter: {
      fun: ['Its first close pictures showed tiny flares all over the Sun, nicknamed "campfires".',
            'In 2025 it sent the first pictures ever taken of the Sun\'s poles.',
            'Its heat shield is coated with burnt bone charcoal, a coating used in ancient cave paintings.'],
      why: 'Together with Parker and SOHO it watches the star we live next to: the three make SUN CHASERS.',
    },
    bepi: {
      fun: ['Mercury is one of the hardest planets to reach: the Sun\'s pull speeds you up, so BepiColombo needs nine flybys to slow down.',
            'Even on Mercury, closest to the Sun, there is water ice in craters that never see sunlight.',
            'It is two orbiters in one, from Europe and Japan, travelling as a stack.'],
      why: 'The smallest planet gets the least attention, and BepiColombo is Europe\'s and Japan\'s way of fixing that.',
    },
    juno: {
      fun: ['Juno carries three LEGO figures made of aluminium: Galileo, the god Jupiter and the goddess Juno.',
            'Anyone can download its JunoCam pictures and process them; many of the famous Jupiter images were made by the public.',
            'When it reached Jupiter in 2016, Juno became the farthest solar-powered spacecraft ever.'],
      why: 'Jupiter is the planet giant exoplanets get compared with, and Juno shows what a giant planet is like up close.',
    },
    clipper: {
      fun: ['It carries a poem by US Poet Laureate Ada Limón, engraved on a metal plate, with 2.6 million names.',
            'Europa\'s hidden ocean may hold about twice as much water as all of Earth\'s oceans.',
            'It is the biggest spacecraft NASA has built for a planetary mission.'],
      why: 'One of the best places to look for life beyond Earth. Kepler asks "are there other worlds?"; Clipper asks "is anyone there?"',
    },
    juice: {
      fun: ['It will be the first spacecraft to orbit a moon other than our own: Ganymede.',
            'Ganymede is bigger than the planet Mercury.',
            'In 2024 it flew past the Moon and then the Earth in two days, a world first.'],
      why: 'Europe\'s mission to Jupiter\'s icy moons, part of JUPITER\'S ENTOURAGE.',
    },
    lucy: {
      fun: ['Lucy will visit more asteroids than any mission before it.',
            'In 2023 it found that its first asteroid, Dinkinesh, has a little moon, Selam.',
            'It carries a plaque with messages from Nobel laureates, poets and members of the Beatles.'],
      why: 'Named after a famous fossil because the Trojan asteroids are fossils too: leftovers from when the planets formed.',
    },
    psyche: {
      fun: ['In 2023 a laser on Psyche sent a video of a cat named Taters from 31 million km away, a test of space internet.',
            'Asteroid Psyche is about 220 km wide.',
            'It may be the exposed metal core of a planet that never finished forming.'],
      why: 'A trip to a world made of metal, something no one has ever seen up close.',
    },
    apex: {
      fun: ['It brought home 121.6 grams of asteroid Bennu, the biggest asteroid sample ever returned.',
            'Bennu\'s surface was so loose that the spacecraft would have sunk into it like a ball pit if it had not backed away.',
            'On 13 April 2029 asteroid Apophis will pass closer to Earth than some satellites, bright enough to see without a telescope.'],
      why: 'A spacecraft with two careers: first a sample return, now a close look at the asteroid people once feared might hit us.',
    },
    mro: {
      fun: ['Its HiRISE camera has caught avalanches tumbling down Martian cliffs as they happened.',
            'It has sent home more data than all other Mars missions combined.',
            'It photographed the Curiosity rover under its parachute as it landed.'],
      why: 'The workhorse in Mars orbit: rovers talk to Earth through it, which makes it part of the RED PLANET FLEET.',
    },
    odyssey: {
      fun: ['Arthur C. Clarke gave his blessing to the name, after "2001: A Space Odyssey".',
            'It found signs of lots of water ice just under the surface of Mars.',
            'It is the longest-working spacecraft at another planet.'],
      why: 'A nod to classic science fiction, and a mission that kept quietly working for decades.',
    },
    mex: {
      fun: ['Its radar found signs of liquid water under Mars\'s south polar ice in 2018.',
            'One of its cameras was turned into a "Mars webcam" that posts pictures online.',
            'Its lander Beagle 2 was lost in 2003 and found again in 2015, almost fully unfolded.'],
      why: 'Europe\'s first mission to another planet, with a lost-and-found story worth a clue.',
    },
    tgo: {
      fun: ['It carried the Schiaparelli lander, which crashed in 2016 because a sensor glitch told it it had already landed.',
            'It sniffs Mars\'s air for methane, a gas that living things can make, and found much less than expected.',
            'It relays messages from NASA\'s rovers to Earth.'],
      why: 'A mission about one question: is there something in Mars\'s air that hints at life?',
    },
    curiosity: {
      fun: ['It weighs about 900 kg, as much as a small car.',
            'On its first anniversary on Mars it played "Happy Birthday" to itself with its sample instrument.',
            'It has been driving for so long that its wheels are full of holes and dents.'],
      why: 'A car-sized lab exploring an ancient lake bed: proof that Mars was once a place where microbes could have lived. Search it to watch it at work.',
    },
    perseverance: {
      fun: ['Its parachute hid a secret code: "Dare mighty things" in its orange and white pattern.',
            'Its helicopter Ingenuity carried a tiny piece of fabric from the Wright brothers\' first airplane.',
            'It carries chips with the names of 10.9 million people.'],
      why: 'The rover collecting pieces of Mars to bring home one day, with the first aircraft on another planet as its sidekick. Search it to watch them work.',
    },
    zhurong: {
      fun: ['Zhurong weighs about 240 kg, a little more than Spirit and Opportunity.',
            'China reached Mars orbit, landed and drove a rover on its very first independent Mars mission, a first for any country.',
            'Its lander and rover were set down by a parachute, rockets and a hover phase, like NASA\'s, with a few minutes of "terror" all on autopilot.'],
      why: 'The first rover in the game from outside NASA: the story of driving on Mars belongs to more than one country, and Zhurong is the newest chapter.',
    },
    lunokhod: {
      fun: ['Lunokhod means "Moon walker" in Russian.',
            'It weighed about 756 kg, more than five times as much as Yutu-2.',
            'A ninth, thin wheel trailed behind it to measure how far it had really driven, since the others could slip in the dust.'],
      why: 'The very first rover on another world, 27 years before Sojourner: the story of rovers starts on the Moon.',
    },
    yutu2: {
      fun: ["Chang'e 4 carried a little sealed garden: cotton seeds sprouted inside it in January 2019, the first plants to sprout on the Moon.",
            'In 2019 Yutu-2 spotted something shiny in a small crater; it turned out to be glass melted by an impact.',
            'It weighs about 135 kg, about as much as a big motorbike.'],
      why: "No one had landed on the side of the Moon that always faces away from Earth until Chang'e 4; Yutu-2 is the rover that drove there.",
    },
    spirit: {
      fun: ['Spirit and Opportunity were named by Sofi Collis, a 9-year-old from Arizona, in a NASA essay contest.',
            'Its landing site was named Columbia Memorial Station, and the hills nearby after the seven astronauts of Space Shuttle Columbia.',
            'It was built to drive about 600 metres; it drove more than 7.7 km.'],
      why: 'The twin that never gave up: when a wheel broke it drove backwards, and the broken wheel itself found signs of hot springs. Sojourner, Spirit, Opportunity, Curiosity and Perseverance together tell the whole story of driving on Mars.',
    },
    opportunity: {
      fun: ['Its last data in 2018 was summed up by a reporter as "My battery is low and it\'s getting dark". The rover never sent those words, but the line made people around the world cry.',
            'It landed inside a crater only 22 metres wide, by pure luck: an "interplanetary hole in one".',
            'Wind gusts cleaned its solar panels again and again, which is why it kept going for so long.'],
      why: 'The record holder: built for 90 days, it lasted more than 14 years. A favourite of everyone who followed it, and Spirit\'s twin.',
    },
    sojourner: {
      fun: ['Sojourner\'s top speed was about 1 cm a second: crossing a tennis court would have taken it about 40 minutes.',
            'Pathfinder\'s pictures were among the most popular things on the early web: its website had hundreds of millions of hits in a month.',
            'The rover\'s name came from a 12-year-old\'s essay about Sojourner Truth, chosen from about 3,500 entries.'],
      why: 'Where every Mars rover began. In The Martian, the stranded astronaut drives out to dig up Pathfinder and uses it as his radio to Earth, so it now sits outside the Hab on the Martian farm too.',
    },
    'site-nasa': {
      fun: ['The Vehicle Assembly Building is so big that, on humid days, clouds can form near its ceiling.',
            'Its flag, painted on the side, is 64 metres tall; each star is about 1.8 metres across.',
            'The crawler-transporters are among the largest self-powered land vehicles ever built, and each weighs about 2,700 tonnes.'],
      why: 'The map is full of craft; this is where they start. NASA\'s Florida spaceport is where people left for the Moon, and where the Space Shuttles flew.',
    },
    'site-russia': {
      fun: ['Before his flight, Gagarin stopped the bus to the pad to relieve himself on its wheel; cosmonauts have kept the tradition since.',
            '"Poyekhali!" ("Let\'s go!") was what Gagarin said as his rocket lifted off.',
            'The Soyuz family of rockets has flown more times than any other in history.'],
      why: 'Where the space age began: the first satellite and the first person in space both left from one pad here.',
    },
    'site-china': {
      fun: ['Dong Fang Hong 1, China\'s first satellite, is still in orbit, more than 50 years later.',
            'Chang\'e is the goddess of the Moon in Chinese legend, and Yutu, the jade rabbit, her companion.',
            'Wenchang, China\'s newest launch site, is on a tropical island, Hainan, close to the equator.'],
      why: 'China\'s programme went from its first astronaut in 2003 to its own space station and samples from the Moon\'s far side in about twenty years.',
    },
    'site-esa': {
      fun: ['Rockets launched near the equator get a free push from Earth\'s spin of about 460 metres a second.',
            'Ariane 5 flew 117 times from here, from 1996 to 2023.',
            'Europe\'s Spaceport launched the James Webb Space Telescope, whose pictures the map uses for many worlds.'],
      why: 'Europe\'s door to space: Gaia, which measured the stars on this map, also left from Kourou.',
    },
    'site-india': {
      fun: ['Mangalyaan reached Mars for less money than some Hollywood films about space cost to make.',
            'Chandrayaan means "Moon craft" in Sanskrit; Vikram is named after Vikram Sarabhai, the father of India\'s space programme.',
            'India\'s early rocket parts were famously carried on bicycles and bullock carts in the 1960s and 70s.'],
      why: 'India\'s agency shows how much a careful programme can do: Mars on the first try and a landing near the Moon\'s south pole.',
    },
    'site-japan': {
      fun: ['Hayabusa2 fired a copper bullet into Ryugu to make a small crater and collect material from beneath its surface.',
            'Ryugu is named after the undersea palace in a Japanese folk tale, where a fisherman brings back a treasure box.',
            'SLIM landed upside down on its nose, but still sent pictures home and woke up after the lunar night.'],
      why: 'Japan brought home the first pieces of asteroids, which hold dust from the time the Sun\'s planets formed.',
    },
    'site-spacex': {
      fun: ['Falcon 9 boosters land on drone ships at sea named after spaceships from Iain M. Banks\'s novels, such as Of Course I Still Love You.',
            'Starman\'s car played David Bowie\'s "Space Oddity" on its stereo as it left Earth.',
            'The first Falcon 9 booster to land now stands on display outside SpaceX\'s headquarters in California.'],
      why: 'The first company to fly astronauts to the space station, and the one whose landing boosters changed how rockets are built. The car its first Falcon Heavy carried is still out there, too.',
    },
    roadster: {
      fun: ['The car\'s dashboard screen read DON\'T PANIC!, after The Hitchhiker\'s Guide to the Galaxy.',
            'A small plaque on the mount carries the names of more than 6,000 SpaceX employees.',
            'A data disc on board holds Isaac Asimov\'s Foundation novels.'],
      why: 'The most unusual thing people have sent round the Sun, and the plan\'s first craft drawn where NASA JPL calculates it is. It also shows what a prediction is: the car has not been seen since 2018, so every position after that is worked out, just like the map\'s predictions about planets.',
    },
  };

  // The fun facts come in a fresh random order each time a card is opened (openEggCard calls dealEggFacts), and keep
  // that order while the card stays open, so a redraw never shuffles them under the reader's eyes.
  const eggFactOrder = new Map();
  function dealEggFacts(id) {
    const f = EGG_FACTS[id];
    if (!f) return;
    const order = f.fun.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {   // Fisher-Yates
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    eggFactOrder.set(id, order);
  }

  function eggFactsHtml(egg) {
    const f = EGG_FACTS[egg.id];
    if (!f) return '';
    if (!eggFactOrder.has(egg.id)) dealEggFacts(egg.id);
    return `<h3 class="facts-title">FUN FACTS</h3>
      <ul class="facts">${eggFactOrder.get(egg.id).map(i => `<li>${esc(f.fun[i])}</li>`).join('')}</ul>
      <h3 class="facts-title">WHY IT'S HERE</h3>
      <p>${esc(f.why)}</p>`;
  }

  // ---------------------------------------------------------------- the two models: Star Gazer and Colossus
  // Searching "star gazer" opens the page of Star Gazer V3, the model that scored every candidate on the map;
  // "colossus" opens its rival, Colossus 2, a giant-planet specialist that was tested as registered and NOT adopted
  // (docs/star-gazer/V4B_RESULTS.md), shown here as EXPERIMENTAL. Finding each earns an achievement. Giant candidates'
  // case files carry a switch between the two scores (export_starmap.py adds `cg` from
  // scripts/pipeline/colossus_score_candidates.py); the map's colours, the next-planets list and the predictions game
  // always use Star Gazer, the adopted model.
  const MODEL_QUERY = /^(the )?(star ?gazer( v3)?|colossus( 2)?)( model| ai)?$/i;
  const COLOSSUS_THRESHOLD = 0.5;   // as registered
  const modelFor = q => { const m = MODEL_QUERY.exec(q); return m ? (/colossus/i.test(m[2]) ? 'colossus' : 'stargazer') : null; };
  const modelPick = () => (progress.model === 'colossus' ? 'colossus' : 'stargazer');

  // The two scores for a case file; the chosen one in bold.
  function modelScores(p, pct) {
    const sg = `Star Gazer ${pct(p.sg)}`;
    if (p.cg == null) return sg;
    const cg = `Colossus ${pct(p.cg)} <span class="tag-exp">EXPERIMENTAL</span>`;
    return modelPick() === 'colossus' ? `<b>${cg}</b> · ${sg}` : `<b>${sg}</b> · ${cg}`;
  }
  function modelSwitchMarkup(detail) {
    if (!detail.planets.some(p => p.status === 'candidate' && p.cg != null)) return '';
    const pick = modelPick(), pressed = m => String(pick === m);
    return `<p class="model-switch">SCORES FROM:
      <button type="button" class="ghost" data-model="stargazer" aria-pressed="${pressed('stargazer')}">STAR GAZER</button>
      <button type="button" class="ghost" data-model="colossus" aria-pressed="${pressed('colossus')}">COLOSSUS · EXPERIMENTAL</button>
      <a href="#colossus">what is Colossus?</a></p>`;
  }
  function wireModelSwitch(root, rerender) {
    root.querySelectorAll('.model-switch button[data-model]').forEach(b => b.addEventListener('click', () => {
      if (progress.model === b.dataset.model) return;
      progress.model = b.dataset.model;
      saveProgress();
      rerender();
    }));
  }

  const MODELS = {
    stargazer: {
      title: 'STAR GAZER', big: '★ STAR GAZER V3 ★', hash: 'star-gazer', ach: 'meet-star-gazer', ink: '#ffd34d',
      intro: 'The AI behind this map. Star Gazer reads each Kepler signal the way an astronomer would, its light curve folded on the planet\'s orbit, close up on the transit, odd and even dips, any second eclipse and the star\'s wobble on the camera, together with the catalogue numbers, and says how likely it is to be a real planet. Every candidate\'s score here is its answer.',
      facts: [
        'Correct on 97.1% of the Kepler signals NASA has already ruled on (plus or minus 0.4), in a five-fold test where the stars it was tested on were never seen in training.',
        'It finds 96 to 100% of the confirmed small planets; giant planets are its weak spot, which is what Colossus tried to fix.',
        'Its design was frozen before it saw the test data, and three registered attempts to beat it have failed, so it stays the model.',
        'It colours the map, ranks the next planets, and is the one you compete with in the predictions game.',
        'A model output for learning, not a discovery: only follow-up observations confirm a planet.',
      ],
    },
    colossus: {
      title: 'COLOSSUS', big: '★ COLOSSUS · EXPERIMENTAL ★', hash: 'colossus', ach: 'meet-colossus', ink: '#ff9a3c',
      intro: 'Star Gazer\'s rival, a specialist for giant candidates (6 Earth radii and up), where eclipsing binary stars most often pass for planets. It is Star Gazer\'s network retrained with physics checks and then fine-tuned on giants only. It was tested exactly as registered in advance, and it was not adopted: it is shown here as an experiment, so you can compare.',
      facts: [
        'It found 86.4% of the confirmed giant planets at Star Gazer\'s false-alarm rate, against Star Gazer\'s 81.0%: better at ranking giants.',
        'But its probabilities run high: at 50% it calls binaries planets about three times as often as Star Gazer, so mixed into the whole system it lowered accuracy (96.69% against 97.02%) and failed its registered test.',
        'So treat its numbers as a second opinion on giants, not a verdict; for planets under 6 Earth radii it simply uses Star Gazer\'s answer.',
        'Giant candidates\' case files have a switch: SCORES FROM STAR GAZER or COLOSSUS.',
        'Its full story, numbers and lessons: docs/star-gazer/V4B_RESULTS.md in the project\'s repository.',
      ],
    },
  };

  function drawModelScene(m, seconds) {
    const t = REDUCED_MOTION ? 0 : seconds;
    sctx.fillStyle = '#070b1a'; sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 60; k++) {
      sctx.fillStyle = k % 6 ? '#1e2550' : '#4a5590';
      sctx.fillRect(Math.floor(hash(`md${k}`) * SW), Math.floor(hash(`me${k}`) * SH), 1, 1);
    }
    // a light curve scrolling past, with a transit the model is reading: small for Star Gazer, a deep giant's for Colossus
    const giant = m === MODELS.colossus, base = 70, depth = giant ? 26 : 9, period = 120;
    let prev = null;
    for (let x = 8; x < SW - 8; x++) {   // joined up, so the dip reads as one curve
      const ph = ((x + Math.floor(t * 30)) % period) - period / 2;
      const dip = Math.abs(ph) < 8 ? depth * Math.min(1, (8 - Math.abs(ph)) / (giant ? 2 : 4)) : 0;
      const y = Math.round(base + dip + (hash(`n${x + Math.floor(t * 30)}`) - 0.5) * 2);
      sctx.fillStyle = dip > 0 ? m.ink : '#9aa6d6';
      const top = prev == null ? y : Math.min(y, prev), bottom = prev == null ? y : Math.max(y, prev);
      sctx.fillRect(x, top, 1, bottom - top + 1);
      prev = y;
    }
    pixelText(sctx, giant ? 'COLOSSUS' : 'STAR GAZER', Math.round((SW - textWidth(giant ? 'COLOSSUS' : 'STAR GAZER')) / 2), 22, m.ink);
    const sub = giant ? 'EXPERIMENTAL - NOT ADOPTED' : 'V3 - THE MODEL OF RECORD';
    pixelText(sctx, sub, Math.round((SW - textWidth(sub)) / 2), 34, '#9aa6d6');
    const line = giant ? 'PLANET OR TWO STARS?' : 'PLANET OR NOT?';
    if (Math.floor(t) % 4 < 3) pixelText(sctx, line, Math.round((SW - textWidth(line)) / 2), SH - 40, '#e8ecff');
  }

  function showModel(id, updateHash = true, fromLink = false) {
    const m = MODELS[id];
    selected = null;
    ++selectToken;
    title.textContent = m.title;
    info.innerHTML = `
      <p class="big">${esc(m.big)}</p>
      <p>${esc(m.intro)}</p>
      <h3 class="facts-title">${id === 'colossus' ? 'THE REGISTERED TEST' : 'HOW GOOD IT IS'}</h3>
      <ul class="facts">${m.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p><a href="${id === 'colossus' ? '#star-gazer' : '#colossus'}">${id === 'colossus' ? 'meet Star Gazer, the model of record' : 'meet Colossus, the experimental rival'}</a></p>
      <p class="note">Both are model outputs for education, not discoveries or classifications${fromLink ? '' : ' · you found a hidden page!'}</p>`;
    setScene({ custom: seconds => drawModelScene(m, seconds) });
    if (!fromLink) achieve(m.ach);   // MEET STAR GAZER stays a search until its reviewed redesign (owner, 20 Dec)
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
    if (updateHash) setHash(`#${m.hash}`);
  }
  // Star Gazer's page is linked wherever its scores are (NAV-007): the map legend, a candidate system, RESEARCH.
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-star-gazer]')) return;
    if (galleryDialog.open) galleryDialog.close();
    showModel('stargazer', true, true);
    revealPick();
  });

  // ---------------------------------------------------------------- achievement metadata (KF-013)
  // docs/plans/KNOWLEDGE_FOUNDATIONS.md: each achievement's difficulty (its trophy tier), category (its group), the
  // worlds it is about, the achievements related to it and the ones that naturally come next. A chain is steps of
  // the same kind, in order; siblings are the same kind in no order. Secret achievements are never in a chain or a
  // sibling list, so nothing here names one (tests/test_web_data.py checks). Rarity among explorers would need the
  // account database's counts, which are not online, so it is not computed here.

  const ACH_CHAINS = [
    ['first-light', 'star-hopper', 'census'],
    ['first-call', 'prophet', 'seer'],
    ['cassandra', 'contrarian'],
    ['comet-catcher', 'tail-chaser'],
    ['rock-hound', 'asteroid-catcher'],
    ['shooting-star', 'meteor-catcher'],
    ['daily', 'streak'],
    ['curious', 'mission-control', 'grand-tour'],
    ['first-outfit', 'visiting-hours'],
    ['first-outfit', 'rare-threads', 'runway'],
    ['first-outfit', 'walk-in-closet', 'space-wardrobe'],
    ['lunar-drivers', 'rover-roster'],
    ['red-fleet', 'rover-roster'],
    ['meet-star-gazer', 'meet-colossus'],
    ['tatooine', 'double-sunset'],
  ];
  const ACH_SIBLINGS = [
    ['first-rock', 'eight-worlds', 'cousin', 'eden', 'puff', 'tiny', 'ocean-world', 'moon-hunter'],
    ['believer', 'skeptic', 'coin'],
    ['red-fleet', 'jupiter-crew', 'sun-chasers', 'l2', 'interstellar', 'dwarf-king'],
    ['where-people-walked', 'hidden-oceans', 'galilean', 'saturn-seven', 'uranus-five', 'round-moons', 'flight-log', 'edge-of-the-sun'],
  ];

  // id -> { difficulty, category, worlds: [system names], related: [ids], next: [ids] }
  const ACH_META = new Map(ACHIEVEMENTS.map(a => [a.id, { difficulty: a.tier, category: a.g, worlds: [], related: [], next: [] }]));
  for (const [system, id] of Object.entries(FAMOUS)) ACH_META.get(id).worlds.push(system);
  ACH_META.get('tatooine').worlds.push('Kepler-16');   // the first planet found circling two stars
  ACH_META.get('moon-hunter').worlds.push(...MOON_HOSTS);   // the two giants with a candidate moon
  for (const list of [...ACH_CHAINS, ...ACH_SIBLINGS]) {
    for (const id of list) {
      const m = ACH_META.get(id);
      for (const other of list) if (other !== id && !m.related.includes(other)) m.related.push(other);
    }
  }
  for (const chain of ACH_CHAINS) {
    chain.forEach((id, i) => {
      const m = ACH_META.get(id), after = chain[i + 1];
      if (after && !m.next.includes(after)) m.next.push(after);
    });
  }

  // ---------------------------------------------------------------- ranks: trophies, badges and a star's life
  // Pixel art for the achievements and the rank shown in the page header (docs/star-map/STAR_GAZER_MISSION.md):
  // a trophy per difficulty (bronze, silver, gold, a galaxy cup for secrets), a space lock for locked ones,
  // a badge per completed set, and your rank as the life of a star, from stardust to a black hole. Concept
  // art: pixel-art/icons/, pixel-art/emblems/.
  function pix(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
  const noise = (...a) => { const v = Math.sin(a.reduce((s, n, i) => s + (i + 1) * 12.9898 * n, 0) + 78.233) * 43758.5453; return v - Math.floor(v); };

  // Draw a 16 x 16 piece of art (a function of (put, t)) at (x, y), `scale` canvas pixels per art pixel;
  // `silhouette` paints every pixel in one dark colour (locked / not earned yet).
  function drawArt(ctx, art, x, y, scale = 1, t = 0, silhouette = false) {
    const put = (ax, ay, c) => {
      if (ax < 0 || ay < 0 || ax >= 24 || ay >= 24) return;
      ctx.fillStyle = silhouette ? '#1c2245' : c;
      ctx.fillRect(x + ax * scale, y + ay * scale, scale, scale);
    };
    art(put, t);
  }
  function discArt(put, cx, cy, r, colour) {   // colour(dx, dy, f) with f = distance / r
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
        if (d <= r) put(x, y, colour(dx, dy, d / r));
      }
    }
  }
  function ringArt(put, cx, cy, rx, ry, colour, keep = () => true, step = 0.05) {
    for (let a = 0; a < 2 * Math.PI; a += step) {
      if (keep(a)) put(Math.round(cx - 0.5 + rx * Math.cos(a)), Math.round(cy - 0.5 + ry * Math.sin(a)), colour);
    }
  }

  // ---- trophies (pixel-art/icons/draft_trophy*.png)
  const TROPHY_ART = [
    '..OyyyyyyyyyyO..', 'oo.yYYyyyyyyo.oo', 'o..yYyyyyyyyo..o', 'o..yYyyyyyyyo..o',
    '.o.yYyyyyyyyo.o.', '..oyyyyyyyyyoo..', '....oyyyyyyo....', '.....oyyyyo.....',
    '......oyyo......', '.......yo.......', '.......yo.......', '.....oyyyyo.....',
    '....pPPPPPPp....', '....pPPPPPPp....', '...dppppppppd...', '...dddddddddd...',
  ];
  const TIERS = {   // highlight, body, edge, dark edge; name shown on the card
    common: { ink: ['#f3c9a0', '#cd7f45', '#a85f2c', '#6e3a18'], name: 'COMMON' },
    rare: { ink: ['#ffffff', '#c9d2de', '#9aa6b8', '#5d6878'], name: 'RARE' },
    epic: { ink: ['#fff1b0', '#ffc93c', '#e89a1c', '#a8620e'], name: 'EPIC' },
    secret: { ink: ['#e9d5ff', '#3a2a7a', '#6a3fb0', '#2a1a55'], name: 'SECRET' },
    legend: { ink: ['#fff1b0', '#ffc93c', '#e89a1c', '#a8620e'], name: 'LEGENDARY' },
  };
  const trophyArt = tier => (put, t) => {
    const [Y, y, o, O] = TIERS[tier].ink, ink = { Y, y, o, O, P: '#a8708f', p: '#7a4a6e', d: '#4a2a44' };
    TROPHY_ART.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') put(c, r, ink[ch]); }));
    if (tier === 'epic') [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => put(8 + dx, 3 + dy, dx || dy ? Y : '#ffffff'));
    if (tier === 'rare') { put(8, 3, '#9fd8ff'); put(7, 3, '#4a7fd6'); put(8, 4, '#4a7fd6'); }
    if (tier === 'secret') {   // a spiral galaxy in the bowl, slowly turning
      TROPHY_ART.slice(0, 9).forEach((row, r) => [...row].forEach((ch, c) => {
        if (!'yYo'.includes(ch)) return;
        const dx = c - 7.5, dy = (r - 2.8) * 1.6, d = Math.hypot(dx, dy);
        const arm = Math.cos(2 * Math.atan2(dy, dx) - d * 1.1 - t * 0.8);
        put(c, r, d < 0.9 ? '#ffffff' : d < 1.8 ? '#e9d5ff' : arm > 0.55 ? '#b56cff' : arm > -0.1 ? '#6a3fb0' : '#2a1e5a');
      }));
      for (const [sx, sy] of [[3, 1], [12, 3], [5, 6]]) put(sx, sy, '#9fd8ff');
    }
  };
  // The harder achievements get their own trophy: the tier's cup with a symbol of what they're for (7 x 6
  // pixels on the bowl). Letters are colours (SYMBOL_INK); '.' leaves the cup showing.
  const SYMBOL_INK = {
    r: '#c45a32', R: '#8e3d22', w: '#ffffff', b: '#9fd8ff', B: '#2f4fae', k: '#151a2c', y: '#ffd34d', o: '#ff9a3c',
    v: '#b56cff', V: '#6a3fb0', g: '#4fd17a', t: '#e6d3a8', T: '#a8774c', s: '#d6dae2', m: '#7d8596',
  };
  const SYMBOLS = {
    census: ['w.....w', '...y...', '.w...b.', '..b.w..', 'y....w.', '...w...'],                   // a sky full of stars
    cartographer: ['...r...', '..rrr..', '.kkwkk.', '..sss..', '...s...', '.......'],          // a compass needle
    'mission-control': ['.......', 'BB.s.BB', 'BBsssBB', 'BB.s.BB', '...m...', '..m.m..'],     // a satellite
    'red-fleet': ['..rrr..', '.rrRrr.', '.rRrrr.', '.rrrRr.', '..rrr..', '.......'],           // Mars
    'rover-roster': ['.......', '..sss..', '.sssss.', 'mmmmmmm', 'kk.k.kk', 'kk.k.kk'],             // a rover
    'jupiter-crew': ['..ttt..', '.TTTTT.', '.ttttt.', '.TrTTT.', '..ttt..', '.......'],        // Jupiter and its spot
    'sun-chasers': ['y..y..y', '.yoooy.', 'yoyyyoy', '.yoooy.', 'y..y..y', '.......'],         // the Sun
    curator: ['TTTTTTT', 'TbbbbbT', 'TbbgbbT', 'TbgggbT', 'TTTTTTT', '.......'],               // a framed picture
    'grand-tour': ['..kkk..', '.kyyyk.', 'kyykyyk', '.kyyyk.', '..kkk..', '.......'],          // the Golden Record
    'double-sunset': ['.yy.oo.', 'yyyyooo', '.yy.oo.', 'TTTTTTT', 'T.TTT.T', '.......'],      // two suns setting
    seer: ['..vvv..', '.vwvvv.', '.vvvvv.', '..vvv..', '.TTTTT.', '.......'],                  // a crystal ball
    cassandra: ['.r...r.', '..r.r..', '...r...', '..r.r..', '.r...r.', '.......'],             // "not a planet"
    contrarian: ['..b....', '.bbb...', '..b..o.', '..b..o.', '....ooo', '.....o.'],            // against the flow
    patient: ['.......', '..www..', '.wwkww.', '..www..', '.......', '.......'],               // an eye that waits
    night: ['..yy...', '.yy....', '.yy....', '.yy..w.', '..yy...', '.......'],                 // a crescent moon
    hollow: ['...m...', '.b.m.b.', 'b..m..b', '.b.m.b.', '..mmm..', '.......'],                // an antenna, no reply
    'so-close': ['.rrrrr.', 'r.www.r', 'r.wrw.r', 'r.www.r', '.rrrrr.', '......y'],          // a dart just off the bullseye
    'cosmic-zoom': ['.vvvv..', 'v....v.', 'v.yy..v', 'v.y...v', '.v...v.', '..vvv..'],         // a spiral, the universe
    'lost-in-orbit': ['..www..', '.woooww', '.woooww', '..www.m', '.wwwwm.', '.w.w...'],      // an astronaut, tether loose
    'dwarf-king': ['y.y.y..', 'yyyyy..', '.......', 'w.b.r.t', '.......', '.......'],      // a crown over five little worlds
    houston: ['..TTT..', '..kkk..', 'TTTTTTT', '..www..', '.wooow.', '..www..'],         // the astronaut's cowboy hat
    'space-wardrobe': ['rrr.kkk', 'rrr.kkk', '.......', 'TTT.yyy', 'TTT.yyy', '.......'],   // four hats on the rack
    runway: ['...y...', '..yyy..', 'yyyyyyy', '..yyy..', '.y...y.', '.......'],         // a star of the runway
    'walk-in-closet': ['TTTTTTT', 'T.T.T.T', 'T.T.T.T', 'T.T.T.T', 'TTTTTTT', '.......'],  // a wardrobe
    'tail-chaser': ['......w', '....tww', '..ttt.b', '.ttt.b.', 'ttt.b..', '.......'],     // a comet's tails
    'ufo-spotter': ['.......', '..bbb..', '.bgbgb.', 'sssssss', '.yssy..', '.......'],     // the saucer
    'meteor-catcher': ['......w', '.....g.', '....y..', '...o...', '..r....', '.......'],   // a streak, cooling
    'asteroid-catcher': ['.......', '..ttm..', '.tmmmk.', '.mmmkk.', '..mkk..', '.......'],   // a lumpy rock
    'what-was-that': ['....bb.', '...sss.', '..sssss', 'mm.....', 'mkm....', '.m.....'],   // a saucer, a rock behind
    'space-farmer': ['..www..', '.w...w.', 'w.g.g.w', 'wgggggw', 'TTTTTTT', '.......'],     // a dome over a potato patch
    speedrun: ['bb.w...', '..bbb.w', 'w.bbbbb', '..bbb.w', 'bb.w...', '.......'],              // warp streaks
    goodnight: ['....www', '.....w.', 'ww..www', '.w.....', 'ww.....', '.......'],             // zZ
    'launch-day': ['...w...', '..wbw..', '..www..', '.rwwwr.', '...o...', '..o.o..'],          // a rocket
    streak: ['rrrrrrr', 'wwwwwww', 'wkwkwkw', 'wwwwwww', 'wkwkwyw', 'wwwwwww'],              // a week on the calendar
  };
  const trophyFor = a => (a.id === 'star-gazer' ? starGazerTrophy : !SYMBOLS[a.id] ? trophyArt(a.tier) : (put, t) => {
    trophyArt(a.tier)(put, t);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {   // a dark plaque on the bowl, so the symbol reads on any cup
      if ((r === 0 || r === 5) && (c === 0 || c === 6)) continue;
      put(4 + c, 1 + r, a.tier === 'secret' ? '#1a1240' : '#1c2245');
    }
    SYMBOLS[a.id].forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const blink = a.tier === 'secret' && (ch === 'w' || ch === 'b') && Math.sin(t * 3 + c + r) < -0.6;   // secret symbols twinkle
      put(4 + c, 1 + r, blink ? '#e9d5ff' : SYMBOL_INK[ch]);
    }));
    trophyMarks(a, put);   // e.g. GALACTIC CENSUS level stars (49b-trophies.js)
  });

  // TRUE STAR GAZER: a black hole rising from a pale-blue cup (24 x 24; pixel-art/icons/draft_trophy_star_gazer.png)
  const starGazerTrophy = (put, t) => {
    const OUT = '#1a1f3a';
    for (let y = 11; y < 15; y++) { put(3, y, '#ffc93c'); put(20, y, '#ffc93c'); }
    for (const x of [4, 5, 18, 19]) { put(x, 10, '#ffc93c'); put(x, 15, '#ffc93c'); }
    for (let y = 10; y < 18; y++) {
      const half = 8 - Math.max(0, y - 13) * 1.5, l = Math.round(11.5 - half), r = Math.round(11.5 + half);
      for (let x = l; x <= r; x++) put(x, y, x === l || x === r || y === 17 ? OUT : x < 9 ? '#d6e8f8' : x > 15 ? '#6a8cba' : '#9fc4e8');
    }
    for (const y of [18, 19]) for (let x = 10; x < 14; x++) put(x, y, x === 10 || x === 13 ? OUT : '#6a8cba');
    for (let x = 8; x < 16; x++) put(x, 20, x === 8 || x === 15 ? OUT : '#4a7fd6');
    for (let x = 7; x < 17; x++) put(x, 21, x === 7 || x === 16 ? OUT : '#3a64b4');
    for (let x = 6; x < 18; x++) put(x, 22, OUT);
    discArt(put, 12, 6, 4.6, (dx, dy, f) => (f > 0.87 ? '#e89a1c' : f > 0.74 ? '#ffd34d' : f > 0.64 ? '#fff1b0' : '#000000'));
    for (let x = 1; x < 23; x++) {   // the accretion disk across the bottom of the shadow, turning
      const off = Math.abs(x + 0.5 - 12) / 10.5;
      if (off > 1) continue;
      const glint = noise(Math.round(x + t * 4) % 23) > 0.75;
      put(x, Math.round(8.6 + (x - 12) * 0.1), glint ? '#ffffff' : off < 0.45 ? '#fff1b0' : off < 0.75 ? '#ffc93c' : '#e8782a');
    }
    discArt(put, 12, 14, 2.3, (dx, dy) => (dx + dy < -1 ? '#ff9678' : '#e0602a'));   // a ringed planet on the cup
    for (let x = 8; x < 17; x++) put(x, Math.round(14.4 - (x - 12) * 0.25), '#d6e8f8');
    for (const [sx, sy, c] of [[2, 2, '#ffffff'], [21, 3, '#9fd8ff'], [1, 12, '#ffffff'], [22, 17, '#ffd34d']]) {
      const on = Math.sin(t * 2 + sx) > -0.3;
      put(sx, sy, on ? c : '#4a5590');
      if (on) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(sx + dx, sy + dy, '#4a5590');
    }
  };
  // Locked: a space lock: the shackle is a planet's ring, the body a dark planet, the keyhole a star.
  const spaceLock = put => {
    ringArt(put, 8, 7, 4.2, 5, '#9aa6d6', a => Math.sin(a) < 0, 0.04);
    discArt(put, 8, 11, 5.4, (dx, dy, f) => (dx + dy < -3 ? '#4a5590' : f < 0.82 ? '#2b3566' : '#1e254b'));
    for (let x = 2; x < 14; x++) put(x, x === 2 || x === 13 ? 11 : 10, '#9aa6d6');
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => put(8 + dx, 12 + dy, dx || dy ? '#e89a1c' : '#ffd34d'));
  };

  // ---- set badges: one per achievement group, earned by completing it
  const BADGES = {
    EXPLORER: { name: 'THE COMPASS', art: put => {
      ringArt(put, 8, 8, 6.5, 6.5, '#ffc93c', () => true, 0.03);
      discArt(put, 8, 8, 5.6, () => '#1e254b');
      for (let k = -4; k <= 4; k++) put(8 + Math.round(k * 0.5), 8 - k, k > 0 ? '#ff6b5a' : '#eef2f8');
      put(7, 7, '#ffc93c'); put(8, 8, '#ffc93c');
      for (const [x, y] of [[8, 1], [1, 8], [14, 8], [8, 14]]) put(x, y, '#fff1b0');
    } },
    'FAMOUS WORLDS': { name: 'THE RINGED WORLD', art: put => {
      ringArt(put, 8, 8, 7.4, 2.4, '#d9c79a', a => Math.sin(a) < 0, 0.03);
      discArt(put, 8, 8, 4.6, (dx, dy) => (Math.round(dy) % 3 === 0 ? '#c9a473' : dx + dy < -3 ? '#f0e3c4' : '#e6d3a8'));
      ringArt(put, 8, 8, 7.4, 2.4, '#efe0bd', a => Math.sin(a) >= 0, 0.03);
    } },
    SCIENCE: { name: 'THE LIGHT CURVE', art: put => {
      for (let x = 1; x < 15; x++) { put(x, 1, '#2b3566'); put(x, 14, '#2b3566'); }
      for (let y = 1; y < 15; y++) { put(1, y, '#2b3566'); put(14, y, '#2b3566'); }
      for (let x = 2; x < 14; x++) put(x, x >= 6 && x <= 9 ? (x === 6 || x === 9 ? 9 : 11) : 6, '#4fd17a');
      discArt(put, 12, 4, 1.4, () => '#ffd34d');
    } },
    "STAR GAZER'S GUESSES": { name: 'THE CRYSTAL BALL', art: (put, t) => {
      discArt(put, 8, 7, 5.6, (dx, dy, f) => (dx + dy < -4 ? '#e9d5ff' : f > 0.85 ? '#6a3fb0' : '#9b6cff'));
      const s = Math.sin(t * 2) > 0 ? '#ffffff' : '#fff1b0';
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => put(9 + dx, 8 + dy, dx || dy ? '#ffd34d' : s));
      for (let x = 4; x < 12; x++) { put(x, 13, '#a8620e'); put(x, 14, '#6e3a18'); }
    } },
    'MAP AND TOOLS': { name: 'THE TELESCOPE', art: put => {
      for (let k = 0; k < 9; k++) { put(3 + k, 9 - Math.round(k * 0.7), '#d6dae2'); put(3 + k, 10 - Math.round(k * 0.7), '#9aa6b8'); }
      put(12, 2, '#9fd8ff'); put(12, 3, '#9fd8ff'); put(2, 9, '#454b5e'); put(2, 10, '#454b5e');
      for (let k = 0; k < 5; k++) { put(7 - k, 9 + k, '#a85f2c'); put(7, 9 + k, '#a85f2c'); put(7 + k, 9 + k, '#a85f2c'); }
      put(14, 1, '#ffffff');
    } },
    'EASTER EGGS': { name: 'THE GOLDEN SATELLITE', art: put => {
      for (let y = 5; y < 11; y++) for (let x = 0; x < 5; x++) { put(x, y, (x + y) % 2 ? '#2f4fae' : '#5d7bd6'); put(11 + x, y, (x + y) % 2 ? '#2f4fae' : '#5d7bd6'); }
      for (let y = 5; y < 11; y++) put(5, y, '#9aa6b8'), put(10, y, '#9aa6b8');
      discArt(put, 8, 8, 2.8, (dx, dy) => (dx + dy < -1 ? '#fff1b0' : '#ffc93c'));
      ringArt(put, 8, 3, 2.5, 1, '#eef2f8', a => Math.sin(a) > -0.5);
      put(8, 4, '#d6dae2');
    } },
    WARDROBE: { name: 'THE COAT HANGER', art: put => {   // a hanger with a little scarf
      put(8, 2, '#d6dae2'); put(9, 2, '#d6dae2'); put(9, 3, '#d6dae2'); put(8, 4, '#d6dae2');
      for (let k = 0; k < 6; k++) { put(8 - k, 5 + k, '#ffc93c'); put(8 + k, 5 + k, '#ffc93c'); }
      for (let x = 2; x <= 14; x++) put(x, 11, '#ffc93c');
      for (let y = 8; y < 14; y++) { put(7, y, '#e04a4a'); put(9, y, '#e04a4a'); }
      put(8, 9, '#ff6ec7'); put(8, 12, '#ff6ec7');
    } },
    'SKY WATCH': { name: 'THE SHOOTING STAR', art: put => {   // a comet streaking across a dark square of sky
      for (let k = 0; k < 11; k++) {
        const x = 13 - k, y = 3 + Math.round(k * 0.8);
        put(x, y, k < 2 ? '#ffffff' : k < 5 ? '#f4ecd6' : k < 8 ? '#c9bfa4' : '#7a735f');
        if (k > 1 && k < 9) put(x, y + 1, k < 5 ? '#c9bfa4' : '#7a735f');
      }
      put(14, 2, '#dfefff'); put(13, 2, '#ffffff'); put(14, 3, '#ffffff');
      for (const [x, y] of [[3, 3], [10, 12], [6, 1], [13, 14]]) put(x, y, '#9fd8ff');
    } },
    'TWO SUNS': { name: 'THE TWIN SUNSET', art: (put, t) => {
      discArt(put, 5, 7.5, 3.4, (dx, dy, f) => (f < 0.55 ? '#fff1b0' : '#ffc93c'));
      discArt(put, 11, 9, 2.4, (dx, dy, f) => (f < 0.55 ? '#ffd9a0' : '#ff9a3c'));
      for (let x = 0; x < 16; x++) for (let y = 11; y < 16; y++) {
        const dune = 11 + Math.round(Math.sin(x * 0.6) * 0.8);
        if (y >= dune) put(x, y, y === dune ? '#e0a060' : (x + y) % 3 ? '#a8622c' : '#8a4e22');
      }
      if (Math.sin(t) > 0) put(2, 2, '#ffffff');
    } },
    PREDICTIONS: { name: 'THE HOURGLASS', art: (put, t) => {
      for (let x = 3; x < 13; x++) { put(x, 1, '#c9a24a'); put(x, 14, '#c9a24a'); }
      for (let y = 2; y < 14; y++) {
        const w = Math.round(Math.abs(y - 7.5) * 0.7) + 1;
        put(7 - w, y, '#9fd8ff'); put(8 + w, y, '#9fd8ff');
        const fall = (t * 2) % 6;
        for (let x = 8 - w; x < 8 + w; x++) {
          if ((y > 9 && y > 13 - fall) || (y < 6 && y > 1 + fall)) put(x, y, '#ffd34d');
        }
      }
      put(7, 8, '#ffd34d'); put(8, 7, '#ffd34d');
    } },
    'DAILY SKY': { name: 'THE STAR CALENDAR', art: (put, t) => {
      for (let y = 2; y < 15; y++) for (let x = 2; x < 14; x++) put(x, y, y < 5 ? '#c43c2a' : (x === 2 || x === 13 || y === 14) ? '#9aa6b8' : '#eef2f8');
      for (const x of [4, 11]) { put(x, 1, '#9aa6b8'); put(x, 2, '#454b5e'); }
      const on = Math.sin(t * 2) > -0.3;
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => put(8 + dx, 9 + dy, dx || dy ? '#ffd34d' : on ? '#ffffff' : '#ffd34d'));
    } },
    SECRET: { name: 'THE ALL-SEEING EYE', art: (put, t) => {
      for (let x = 1; x < 15; x++) { const h = Math.round(Math.sqrt(Math.max(0, 1 - ((x - 7.5) / 7) ** 2)) * 4); put(x, 8 - h, '#b56cff'); put(x, 8 + h, '#b56cff'); }
      discArt(put, 8, 8, 3.2, (dx, dy, f) => (f < 0.45 ? '#000000' : '#6a3fb0'));
      put(7, 7, '#ffffff');
      if (Math.sin(t * 1.5) > 0) for (const [x, y] of [[2, 2], [13, 13], [14, 3]]) put(x, y, '#e9d5ff');
    } },
  };

  // ---- the life of a star (pixel-art/emblems/; scripts/starmap/draft_emblems.py)
  const stage = {
    stardust: (put, t) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const n = noise(x >> 1, y >> 1) * 0.6 + noise(x, y) * 0.4 - Math.hypot(x - 7.5, (y - 7.5) * 1.3) / 18;
        if (n > 0.3) put(x, y, n > 0.62 ? '#c87fa0' : n > 0.5 ? '#8a5ea8' : n > 0.4 ? '#4a3f7a' : '#2b2f5e');
      }
      put(3, 4, Math.sin(t * 2) > 0 ? '#ffffff' : '#8a5ea8'); put(12, 11, '#9fd8ff');
    },
    protostar: (put, t) => {
      discArt(put, 8, 8, 3.2, (dx, dy, f) => (f < 0.35 ? '#ffffff' : f < 0.65 ? '#fff1b0' : '#ff9a3c'));
      for (let x = 1; x < 15; x++) put(x, 8, x >= 4 && x <= 11 ? '#7a1f1a' : '#4a3f7a');
      for (const x of [2, 3, 12, 13]) { put(x, 7, '#2b2f5e'); put(x, 9, '#2b2f5e'); }
      const jet = Math.round(Math.sin(t * 3)) + 1;
      for (let k = 0; k < 3 + jet; k++) { put(7, 3 - k, '#4a7fd6'); put(7, 12 + k, '#4a7fd6'); }
    },
    young: (put, t) => {
      discArt(put, 8, 8, 4.5, (dx, dy, f) => (dx < -1 && dy < -1 && f < 0.6 ? '#ffffff' : f < 0.55 ? '#fff1b0' : '#ffd34d'));
      const rays = Math.sin(t * 2) > 0 ? 2 : 1;
      for (let k = 1; k <= rays + 1; k++) for (const [x, y] of [[7, 3 - k], [7, 12 + k], [3 - k, 7], [12 + k, 7]]) put(x, y, '#ffd34d');
    },
    redGiant: (put, t) => {   // a boiling surface: big convection cells drift and change, the star breathes
      const r = 6.3 + 0.3 * Math.sin(t * 1.4), tick = Math.floor(t * 2.5);
      discArt(put, 8, 8, r, (dx, dy, f) => (f > 0.92 ? '#7a1f1a'
        : f > 0.75 || noise(Math.floor(dx / 2), Math.floor(dy / 2), tick % 7) < 0.22 ? '#c43c2a'
        : noise(Math.floor(dx + t * 0.6), Math.floor(dy), tick % 5) < 0.5 ? '#e0602a' : '#ff9a3c'));
    },
    supergiant: (put, t) => {
      const r = 7.4 + 0.4 * Math.sin(t * 2);
      discArt(put, 8, 8, r, (dx, dy, f) => (f > 0.9 ? '#7a1f1a' : noise(Math.floor(dx / 3), Math.floor(dy / 3)) < 0.35 ? '#c43c2a' : '#e0602a'));
      for (let k = 0; k < 10; k++) put(Math.round(7.5 + 7.8 * Math.cos(k * 0.63 + t * 0.3)), Math.round(7.5 + 7.8 * Math.sin(k * 0.63 + t * 0.3)), '#8a5ea8');
    },
    supernova: (put, t) => {
      const p = (t * 0.4) % 1, shell = 3 + 4 * p;
      ringArt(put, 8, 8, shell, shell, p < 0.6 ? '#ff9a3c' : '#c43c2a', a => noise(Math.round(a * 9)) > 0.25, 0.03);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        for (let s = 1; s <= Math.round(2 + 4 * (1 - Math.abs(0.5 - p))); s++) put(Math.round(7.5 + s * Math.cos(a)), Math.round(7.5 + s * Math.sin(a)), s < 3 ? '#fff1b0' : '#ffd34d');
      }
      discArt(put, 8, 8, 1.6, () => '#ffffff');
    },
    pulsar: (put, t) => {
      const a = t * 2.5;
      for (const sign of [1, -1]) for (let s = 2; s < 9; s++) for (const w of [-0.2, -0.1, 0, 0.1, 0.2]) {
        if (Math.abs(w) > 0.05 * s) continue;
        put(Math.round(7.5 + sign * s * Math.cos(a + w)), Math.round(7.5 + sign * s * Math.sin(a + w)), s < 4 ? '#9fd8ff' : s < 6 ? '#b56cff' : '#6a3fb0');
      }
      discArt(put, 8, 8, 1.7, (dx, dy, f) => (f < 0.6 ? '#ffffff' : '#9fd8ff'));
    },
    blackHole: (put, t) => {
      const disk = a => { const n = noise(Math.round((a / (2 * Math.PI) + t * 0.15) * 24) % 24); return n > 0.85 ? '#ffffff' : n > 0.6 ? '#fff1b0' : n > 0.3 ? '#ffd34d' : '#ff9a3c'; };
      for (let a = 0; a < 2 * Math.PI; a += 0.04) if (Math.sin(a) < 0) put(Math.round(7.5 + 7.2 * Math.cos(a)), Math.round(7.5 + 2.2 * Math.sin(a)), disk(a));
      ringArt(put, 8, 8, 5.4, 5.0, '#ff9a3c', a => Math.sin(a) < -0.1, 0.04);
      ringArt(put, 8, 8, 4.4, 4.2, '#e0602a', a => Math.sin(a) > 0.55);
      discArt(put, 8, 8, 3.3, (dx, dy, f) => (f > 0.86 ? '#fff1b0' : '#000000'));
      for (let a = 0; a < 2 * Math.PI; a += 0.04) if (Math.sin(a) >= 0) {
        put(Math.round(7.5 + 7.2 * Math.cos(a)), Math.round(7.5 + 2.2 * Math.sin(a)), disk(a));
        put(Math.round(7.5 + 6.2 * Math.cos(a)), Math.round(7.5 + 1.6 * Math.sin(a)), '#e0602a');
      }
    },
    whiteDwarf: (put, t) => {
      ringArt(put, 8, 8, 6, 6, '#4a7fd6', () => true, 0.09);
      ringArt(put, 8, 8, 5, 5, '#9fd8ff', a => Math.cos(a * 3 + t) > 0, 0.16);
      discArt(put, 8, 8, 1.8, (dx, dy, f) => (f < 0.7 ? '#ffffff' : '#9fd8ff'));
    },
    whiteHole: (put, t) => {
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6 + 0.2, s = 3 + ((t * 3 + k) % 6);
        put(Math.round(7.5 + s * Math.cos(a)), Math.round(7.5 + s * Math.sin(a)), s > 6 ? '#b56cff' : '#9fd8ff');
      }
      ringArt(put, 8, 8, 3.6, 3.6, '#b56cff', () => true, 0.08);
      discArt(put, 8, 8, 2.8, () => '#ffffff');
    },
  };
  const STAGES = [   // reached by the number of achievements (TRUE STAR GAZER excluded)
    { name: 'STARDUST', at: 0, art: stage.stardust, about: 'A cold cloud of gas and dust: every star starts as one.' },
    { name: 'PROTOSTAR', at: 1, art: stage.protostar, about: 'A ball of gas collapsing and heating up inside a dusty disk.' },
    { name: 'YOUNG STAR', at: 5, art: stage.young, about: 'Hydrogen fusion has begun: a star like the Sun.' },
    { name: 'RED GIANT', at: 12, art: stage.redGiant, about: 'Its core runs low on hydrogen and the star swells up.' },
    { name: 'SUPERGIANT', at: 22, art: stage.supergiant, about: 'A heavy star swollen even more, shedding dust.' },
    { name: 'SUPERNOVA', at: 34, art: stage.supernova, about: 'The core collapses and the star explodes.' },
    { name: 'PULSAR', at: 46, art: stage.pulsar, about: 'What is left: a city-sized neutron star, spinning and sweeping beams.' },
    { name: 'BLACK HOLE', at: Infinity, art: stage.blackHole, about: 'Earned only as a TRUE STAR GAZER: not even light escapes.' },
  ];
  const regularCount = () => ACHIEVEMENTS.filter(a => a.id !== 'star-gazer' && progress.ach[a.id]).length;
  function rankIndex() {
    if (progress.ach['star-gazer']) return STAGES.length - 1;
    const n = regularCount();
    let i = 0;
    STAGES.forEach((s, k) => { if (n >= s.at) i = k; });
    return i;
  }
  function rankArt(i = rankIndex()) {   // the final stage can be shown as a white dwarf; a reset after it, as a white hole
    if (i === STAGES.length - 1 && progress.finalEmblem === 'white-dwarf') return stage.whiteDwarf;
    if (i === 0 && progress.whiteHole) return stage.whiteHole;
    return STAGES[i].art;
  }
  const rankName = (i = rankIndex()) => (i === STAGES.length - 1 && progress.finalEmblem === 'white-dwarf' ? 'WHITE DWARF'
    : i === 0 && progress.whiteHole ? 'WHITE HOLE' : STAGES[i].name);
  function nextStage() {
    const i = rankIndex();
    if (i >= STAGES.length - 2) return null;
    return { stage: STAGES[i + 1], left: STAGES[i + 1].at - regularCount() };
  }
  // A badge, once earned, stays earned: when a group gains achievements, its earlier membership is listed here, and
  // completing the group as it was then still counts (FAMOUS WORLDS had six until OCEAN WORLD and MOON HUNTER, 1.9.9.9.6).
  const BADGE_EARLIER = {
    'FAMOUS WORLDS': [['first-rock', 'eight-worlds', 'cousin', 'eden', 'puff', 'tiny']],
  };
  const earnedBadges = () => Object.keys(BADGES).filter(g => ACHIEVEMENTS.filter(a => a.g === g).every(a => progress.ach[a.id])
    || (BADGE_EARLIER[g] || []).some(ids => ids.every(id => progress.ach[id])));

  // Paint every <canvas data-trophy|data-badge|data-stage> inside `root`.
  function paintRankArt(root, t = 1) {
    root.querySelectorAll('canvas[data-trophy]').forEach(c => {
      const ctx = c.getContext('2d'), key = c.dataset.trophy;
      ctx.clearRect(0, 0, c.width, c.height);
      const art = key === 'lock' ? spaceLock : key === 'legend' ? starGazerTrophy : ACH.has(key) ? trophyFor(ACH.get(key)) : trophyArt(key);
      drawArt(ctx, art, 0, 0, 1, t);
    });
    root.querySelectorAll('canvas[data-badge]').forEach(c => {
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      drawArt(ctx, BADGES[c.dataset.badge].art, 0, 0, 1, t, c.dataset.locked === '1');
    });
    root.querySelectorAll('canvas[data-constellation]').forEach(c => drawConstellation(c, t));
    root.querySelectorAll('canvas[data-stage]').forEach(c => {
      const ctx = c.getContext('2d'), i = Number(c.dataset.stage);
      ctx.clearRect(0, 0, c.width, c.height);
      drawArt(ctx, rankArt(i), 0, 0, 1, t, c.dataset.locked === '1');
    });
  }

  // ---- in the page header: emblem, rank name, bar, count and percentage (click: the explorer profile)
  const rankBox = document.getElementById('rank');
  const rankCanvas = document.getElementById('rank-emblem');
  function renderHeaderRank() {
    const i = rankIndex(), n = ACHIEVEMENTS.filter(a => progress.ach[a.id]).length;
    document.getElementById('rank-name').textContent = rankName(i) + (progress.ach['star-gazer'] ? ' · STAR GAZER' : '');
    document.getElementById('rank-count').textContent = `${n}/${ACHIEVEMENTS.length}`
      + ` · ${Math.round(100 * n / ACHIEVEMENTS.length)}%`;
    document.getElementById('rank-bar').style.width = `${Math.round(100 * n / ACHIEVEMENTS.length)}%`;
    const next = nextStage();
    rankBox.title = `Your star: ${rankName(i)}. ${STAGES[i].about}${next ? ` Next: ${next.stage.name} in ${plural(next.left, 'achievement')}.` : ''} Open your achievements.`;
    drawHeaderEmblem(performance.now());
  }
  let lastEmblem = 0;
  function drawHeaderEmblem(now) {   // called by the animation loop (~8 fps with the map)
    if (now - lastEmblem < 110 && now) return;
    lastEmblem = now;
    const ctx = rankCanvas.getContext('2d'), t = REDUCED_MOTION ? 1 : now / 1000;
    ctx.clearRect(0, 0, 16, 16);
    drawArt(ctx, rankArt(), 0, 0, 1, t);
  }
  // The Achievements tab moves while it's open: emblems, badges and trophies (~8 frames a second).
  let achLast = 0, achLoop = false;   // one loop at a time, however often the tab re-renders
  function animateAchievements(now) {
    if (!galleryDialog.open || panes.ach.hidden || REDUCED_MOTION) { achLoop = false; return; }
    if (now - achLast > 120) { paintRankArt(panes.ach, now / 1000); achLast = now; }
    requestAnimationFrame(animateAchievements);
  }
  const startAchievementsAnimation = () => { if (!achLoop) { achLoop = true; requestAnimationFrame(animateAchievements); } };
  function pulseHeader() {
    rankBox.classList.remove('pulse');
    void rankBox.offsetWidth;
    rankBox.classList.add('pulse');
  }
  rankBox.addEventListener('click', () => { detailEgg = null; galleryDialog.showModal(); showTab('profile'); });   // 49h-profile.js

  // Called by achieve() with the rank and badges from before the new achievement.
  function afterAchievement(rankBefore, badgesBefore) {
    const rankAfter = rankIndex();
    if (rankAfter !== rankBefore) {
      toast('rank', 'YOUR STAR EVOLVED', `${rankName(rankBefore)} → ${rankName(rankAfter)}. ${STAGES[rankAfter].about}`, null, rankArt(rankAfter));
      pulseHeader();
    }
    for (const g of earnedBadges()) {
      if (!badgesBefore.includes(g)) { toast('badge', `BADGE: ${BADGES[g].name}`, `Every ${g.toLowerCase()} achievement. It's on your explorer profile.`, null, BADGES[g].art); pulseHeader(); }
    }
    renderHeaderRank();
  }

  // ---- TRUE STAR GAZER: open every star system on the map
  const seenStars = new Set((progress.seen || '').split(',').filter(Boolean));
  function syncSeen() { seenStars.clear(); for (const k of progress.seen.split(',')) if (k) seenStars.add(k); }
  const starKey = s => Number(s[COL.kepid]).toString(36);   // every star on the map has its own Kepler ID
  const gazeTotal = () => STARS.length;
  const gazeCount = () => STARS.reduce((n, s) => n + (seenStars.has(starKey(s)) ? 1 : 0), 0);
  const GAZE_REVEAL = 100, GAZE_UNSEEN = 3500;
  let gazeWave = 0;
  function starSeen(s) {
    const key = starKey(s);
    if (seenStars.has(key)) return;
    seenStars.add(key);
    progress.seen = [...seenStars].join(',');
    saveProgress();
    if (highlightSets.unseen?.delete(s)) {   // the UNSEEN highlight updates as you go: the star goes dark, the count drops
      const chip = document.querySelector('#highlights [data-key="unseen"]');
      if (chip) chip.textContent = `unseen (${fmt(highlightSets.unseen.size)})`;
      if (highlight === 'unseen') renderBase();
    }
    const n = gazeCount();
    checkLevels();
    if (n >= GAZE_REVEAL) ensureUnseenChip();
    if (n >= gazeTotal()) finale();
  }
  function finale() {
    if (progress.ach['star-gazer']) return;
    achieve('star-gazer');
    gazeWave = performance.now();
    fanfare('legend');
    toast('legend', 'TRUE STAR GAZER', 'Only those who look upon every star discover the field was only the beginning.', null, starGazerTrophy);
    wake();
  }
  function drawGazeWave(t) {   // the whole map flashes violet, from the centre out (from drawMap)
    if (!gazeWave) return;
    const r = (t - gazeWave) / 1000 * 110;
    if (r > MW) { gazeWave = 0; renderBase(); return; }
    mctx.fillStyle = '#b56cff';
    screen.forEach(([x, y]) => { const d = Math.hypot(x - MW / 2, y - MH / 2); if (d < r && d > r - 18) mctx.fillRect(x - 1, y - 1, 2, 2); });
  }
  function ensureUnseenChip() {   // the map's UNSEEN highlight, once the mission has shown itself
    const box = document.getElementById('highlights');
    if (!box || box.querySelector('[data-key="unseen"]') || gazeCount() < GAZE_REVEAL) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip unseen'; b.dataset.key = 'unseen';
    b.setAttribute('aria-pressed', 'false');
    b.textContent = 'unseen';
    b.title = 'Light up the star systems you haven\'t opened yet';
    b.addEventListener('click', () => {
      highlightSets.unseen = new Set(STARS.filter(s => !seenStars.has(starKey(s))));
      highlight = highlight === 'unseen' ? null : 'unseen';
      box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.key === highlight)));
      b.textContent = `unseen (${fmt(highlightSets.unseen.size)})`;
      renderBase();
    });
    box.appendChild(b);
  }
  function gazeCard() {   // the final mission's card in the Achievements tab: visible from day 1, the riddle grows
    const n = gazeCount(), total = gazeTotal(), done = Boolean(progress.ach['star-gazer']);
    const riddle = n >= total / 2 || done ? 'Only those who look upon every star… and leave none unseen.' : 'Only those who look upon every star…';
    return `<div class="gaze-card${done ? ' on' : ''}">
      <canvas width="24" height="24" data-trophy="${done ? 'legend' : 'lock'}" aria-hidden="true"></canvas>
      <div><b>${done ? 'TRUE STAR GAZER' : 'THE FINAL MISSION · TRUE STAR GAZER'}</b>
        <span>${done ? 'Only those who look upon every star discover the field was only the beginning.' : esc(riddle)}</span>
        <span class="ach-bar"><span data-w="${Math.round(100 * n / total)}"></span></span>
        <span class="ach-progress">${fmt(n)} / ${fmt(total)} star systems${n >= GAZE_UNSEEN && !done ? ' · try the UNSEEN highlight under the map' : ''}</span>
        ${done ? `<span class="ach-date">earned ${esc(niceDate(progress.ach['star-gazer']))}</span>` : ''}</div></div>`;
  }
  const niceDate = iso => {
    const [y, m, d] = String(iso).split('-').map(Number);
    return y ? `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}` : '';
  };

  // ---- 🏆 next planets: a podium of the top candidates (instead of an empty drawing)
  function drawPodium(seconds) {
    sctx.fillStyle = '#070b1a';
    sctx.fillRect(0, 0, SW, SH);
    for (let k = 0; k < 50; k++) {
      sctx.fillStyle = k % 6 === 0 ? '#4a5590' : '#1e2550';
      sctx.fillRect(Math.floor(hash('pd' + k) * SW), Math.floor(hash('pe' + k) * SH), 1, 1);
    }
    const top = (DATA.leaderboard?.top || []).slice(0, 3);
    const t = REDUCED_MOTION ? 0 : seconds;
    pixelText(sctx, 'WHICH WILL BE NEXT?', Math.round(CX - textWidth('WHICH WILL BE NEXT?') / 2), 6, '#ffd34d');
    const places = [[CX, 44, '#ffc93c', '1'], [CX - 78, 30, '#c9d2de', '2'], [CX + 78, 20, '#cd7f45', '3']];
    top.forEach((row, i) => {
      const [x, h, colour, label] = places[i], base = SH - 6, topY = base - h;
      sctx.fillStyle = colour;
      sctx.fillRect(Math.round(x - 26), topY, 52, h);
      sctx.fillStyle = shade(colour, 0.6);
      sctx.fillRect(Math.round(x - 26), topY + h - 3, 52, 3);
      pixelText(sctx, label, Math.round(x - 1), topY + 4, '#070b1a');
      const r = Math.min(9, planetSize(row.radius) + 2), py = topY - r - 16 + Math.round(Math.sin(t * 1.5 + i) * 1.5);
      hollow(sctx, x, py, r, '#9fd8ff');   // still a candidate: hollow, like on the map
      if (Math.sin(t * 2 + i * 2) > 0.2) pixelText(sctx, '?', Math.round(x - 1), py - 2, '#ffd34d');
      const name = String(row.system).toUpperCase().slice(0, 12);
      pixelText(sctx, name, Math.round(x - textWidth(name) / 2), py - r - 9, '#c8d0ff');
      const sg = `${Math.round((row.sg ?? 0) * 100)}%`;
      pixelText(sctx, sg, Math.round(x - textWidth(sg) / 2), topY + 12, '#070b1a');
    });
  }

  queueMicrotask(() => { renderHeaderRank(); ensureUnseenChip(); });

  // ---------------------------------------------------------------- trophies: hologram, constellations, showcase
  // Click a trophy and a projector beams it up as a turning hologram, next to an ARTIFACT SCAN readout. Each
  // achievement group is a constellation whose stars light up as you earn them (complete it and the lines
  // draw in). Up to three trophies can be pinned to the explorer profile (the showcase). Unlocking can play a short
  // 8-bit fanfare (off by default). GALACTIC CENSUS has levels; secrets get a riddle once you've earned ten.

  // One line of lore per trophy in the readout (the rest show how they were earned).
  const ARTIFACT_LOG = {
    census: 'Kepler watched about 150,000 stars at once; this map holds every one with a planet or a candidate.',
    cartographer: 'People mapped the stars long before telescopes: star catalogues are more than 2,000 years old.',
    'mission-control': "Nineteen of humanity's spacecraft beyond Earth orbit are on this map.",
    'red-fleet': 'Mars has more working spacecraft around it and on it than any planet except Earth.',
    'meet-colossus': 'Most giant candidates that turn out false are two stars eclipsing each other, not a planet.',
    'lunar-drivers': 'Lunokhod 1 drove on the Moon in 1970, a year after the first people walked there.',
    'rover-roster': 'Rovers have driven on two worlds besides Earth, the Moon and Mars, sent by three countries.',
    'jupiter-crew': "Jupiter has 95+ known moons; Europa may hold more water than all of Earth's oceans.",
    'sun-chasers': 'Parker Solar Probe is the fastest object ever built: about 690,000 km/h.',
    curator: 'Every photo in the Galleria is a real NASA image, credited to its mission.',
    'grand-tour': 'The Golden Record carries greetings in 55 languages and music from Bach to Chuck Berry.',
    'double-sunset': 'Kepler-16 b, found in 2011, was the first planet seen transiting two stars.',
    'ocean-world': "A study finds Kepler-138 d is made more like Jupiter's icy moons than like Earth.",
    'hidden-oceans': "Europa's ocean may hold twice as much water as Earth's, under ice 15 to 25 kilometers thick.",
    'where-people-walked': 'Twelve people walked on the Moon, from Apollo 11 in 1969 to Apollo 17 in 1972.',
    galilean: 'Galileo saw four points of light circle Jupiter in January 1610: proof that not everything goes round the Earth.',
    'saturn-seven': 'Huygens, Cassini and Herschel found these seven between 1655 and 1789; Cassini, the spacecraft, is named after one of them.',
    'uranus-five': 'Voyager 2 is the only spacecraft to have visited Uranus, in January 1986, and saw all five up close.',
    'edge-of-the-sun': 'Sedna never comes closer to the Sun than 76 AU, more than twice as far out as Neptune.',
    'flight-log': 'Luna 2 was the first craft to reach another world: it hit the Moon on 13 September 1959.',
    'round-moons': 'Nineteen moons are big enough for their own gravity to pull them round; Ganymede, the largest, is bigger than Mercury.',
    'moon-hunter': 'No moon outside the Solar System has been confirmed yet; these two are the best-known candidates.',
    seer: 'Oracles read the sky for omens; astronomers read light curves.',
    cassandra: 'In the myth, Cassandra saw the truth and nobody believed her.',
    contrarian: 'Many discoveries began with someone disagreeing with everyone else.',
    patient: 'Kepler stared at the same patch of sky for four years without looking away.',
    night: 'Most telescopes only work in the dark: astronomy is a night shift.',
    hollow: 'People have listened for signals from the stars since 1960. No reply yet.',
    'so-close': 'Galileo drew Neptune in 1612 and took it for a star: so close, 234 years before its discovery.',
    'cosmic-zoom': 'The observable universe is about 93 billion light-years across; Kepler looked a few thousand into it.',
    'lost-in-orbit': 'Astronauts on spacewalks stay tethered; in 1984 Bruce McCandless flew free, 100 metres from the Shuttle.',
    'dwarf-king': 'The IAU recognises five dwarf planets; dozens more Kuiper Belt worlds may one day join them.',
    houston: 'Apollo 13, 13 April 1970: "Houston, we\'ve had a problem." The crew made it home four days later.',
    'space-wardrobe': 'A real spacesuit, NASA\'s EMU, weighs about 145 kg on Earth and is made to measure.',
    runway: 'Spacesuits are white to reflect sunlight: in direct Sun, a dark suit would overheat.',
    'walk-in-closet': 'Astronauts on the space station can\'t wash clothes; worn clothing is packed away as rubbish.',
    'comet-catcher': 'A comet\'s tails always point away from the Sun, so leaving the Sun, a comet travels tail-first.',
    'rock-hound': 'Asteroid Ida has its own little moon, Dactyl: Galileo spotted it in 1993.',
    'tail-chaser': 'Comets have two tails: a curved, whitish one of dust and a straight, bluish one of charged gas.',
    'meteor-catcher': 'Most meteors are grains of dust no bigger than sand, burning up about 100 km above the ground.',
    'asteroid-catcher': 'In 2022 NASA\'s DART spacecraft hit the asteroid moonlet Dimorphos and changed its orbit: a first test of planetary defence.',
    'ufo-spotter': 'UFO means unidentified flying object. NASA set up a study team on such sightings in 2022; nothing alien so far.',
    'what-was-that': 'Most asteroids orbit between Mars and Jupiter, so far apart that spacecraft fly through the belt without trouble.',
    'space-farmer': 'NASA\'s Veggie garden on the ISS gave astronauts their first space-grown salad in August 2015.',
    speedrun: 'Voyager 1 travels about 17 km every second.',
    goodnight: "Kepler's last command was sent on 15 November 2018.",
    'launch-day': 'Kepler launched on a Delta II rocket from Cape Canaveral on 7 March 2009.',
    'star-gazer': 'Every star on the map, seen. Very few ever get here.',
  };
  // Riddles for the secret achievements, shown once ten achievements are earned.
  const SECRET_HINTS = {
    patient: 'Kepler never looked away. Can you hold your gaze on one system?',
    night: 'Some astronomers only work when the Sun is down… far down.',
    hollow: 'Keep calling into the void, even when nothing answers.',
    'so-close': 'A near miss counts too. Search a hidden name, and slip a letter.',
    'lost-in-orbit': 'Not every flare in the dark is a star. Watch the universe long enough.',
    houston: 'The one you found drifting might be glad of a visit.',
    'space-wardrobe': 'Visit the lost one often enough and the wardrobe opens.',
    'what-was-that': 'Keep an eye on the saucer: sometimes it has company.',
    speedrun: 'Some discoveries arrive in a rush, one after another.',
    goodnight: 'A telescope said goodbye on a November night. Visit on that day.',
    'launch-day': 'Return on the day it all began, in March.',
  };
  const secretHint = a => (regularCount() >= 10 && SECRET_HINTS[a.id] ? `Riddle: ${SECRET_HINTS[a.id]}` : '');

  // ---- GALACTIC CENSUS levels: 50, 500, 1,000 systems (stars on the trophy's base)
  const CENSUS_LEVELS = [50, 500, 1000];
  const censusLevel = () => Math.max(progress.ach.census ? 1 : 0, CENSUS_LEVELS.filter(n => gazeCount() >= n).length);
  function trophyMarks(a, put) {   // called by trophyFor (49-ranks.js) after the cup and symbol
    if (a.id !== 'census') return;
    for (let k = 0; k < censusLevel(); k++) put(6 + 2 * k, 13, '#fff1b0');
  }
  const levelText = a => (a.id === 'census' && progress.ach.census
    ? ` · LEVEL ${censusLevel()}/3 ${'★'.repeat(censusLevel())}${'☆'.repeat(3 - censusLevel())}` : '');
  function checkLevels() {
    const level = censusLevel();
    if (!progress.ach.census || level <= (progress.levels.census || 1)) return;
    progress.levels.census = level;
    saveProgress();
    toast(`ach tier-epic`, `GALACTIC CENSUS ${'★'.repeat(level)}`, `Level ${level}: ${fmt(CENSUS_LEVELS[level - 1])} star systems seen.`,
          null, trophyFor(ACH.get('census')));
    fanfare('epic');
  }

  // ---- constellations: one per group, a star per achievement
  function drawConstellation(canvas, t) {
    const g = canvas.dataset.constellation, list = ACHIEVEMENTS.filter(a => a.g === g);
    const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), gi = [...new Set(ACHIEVEMENTS.map(a => a.g))].indexOf(g);
    ctx.clearRect(0, 0, W, H);
    // stars on a loose, open loop (each group its own shape), joined in order like a constellation figure
    const cx = W / 2, cy = H / 2, rx = Math.min(W * 0.36, 14 + list.length * 7), ry = H * 0.34, a0 = noise(gi, 9) * Math.PI * 2;
    const pts = list.map((a, k) => {
      const ang = a0 + (k / Math.max(1, list.length)) * Math.PI * 1.7, wob = 0.7 + noise(gi, k) * 0.5;
      return [Math.round(cx + rx * wob * Math.cos(ang) + (noise(k, gi) - 0.5) * 6),
              Math.round(cy + ry * wob * Math.sin(ang) + (noise(gi + 5, k) - 0.5) * 4), Boolean(progress.ach[a.id])];
    });
    const done = pts.every(p => p[2]);
    for (let k = 1; k < pts.length; k++) {   // the lines: bright between two earned stars, faint otherwise
      const [x0, y0, on0] = pts[k - 1], [x1, y1, on1] = pts[k], lit = on0 && on1, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      ctx.fillStyle = done ? '#fff1b0' : lit ? '#ffd34d' : '#1e2550';
      for (let j = 0; j <= n; j += lit || done ? 1 : 3) ctx.fillRect(Math.round(x0 + (x1 - x0) * j / n), Math.round(y0 + (y1 - y0) * j / n), 1, 1);
    }
    pts.forEach(([x, y, on], k) => {
      if (!on) { ctx.fillStyle = '#3a4888'; ctx.fillRect(x, y, 1, 1); return; }
      const twinkle = Math.sin(t * 2 + k * 1.7) > 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = twinkle ? '#fff1b0' : '#ffd34d';
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillRect(x + dx, y + dy, 1, 1);
      if (twinkle && done) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { ctx.fillStyle = '#8a6d1f'; ctx.fillRect(x + dx, y + dy, 1, 1); }
    });
  }

  // ---- the hologram projector
  const holo = document.getElementById('holo'), holoCanvas = document.getElementById('holo-canvas');
  let holoId = null, holoLast = 0;
  function openHologram(id) {
    const a = ACH.get(id);
    if (!a) return;
    holoId = id;
    const on = progress.ach[id], hidden = a.secret && !on;
    const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    document.getElementById('holo-data').innerHTML = `
      <b class="holo-title">▣ ARTIFACT SCAN</b>
      <dl>${row('DESIGNATION', hidden ? '█████████' : esc(a.title))}
        ${row('CLASS', esc(TIERS[a.tier].name))}
        ${row('STATUS', on ? `ACQUIRED · ${esc(niceDate(on))}` : 'SIGNAL ENCRYPTED')}
        ${row('ORIGIN', hidden ? esc(secretHint(a) || 'Unknown. Keep exploring.') : esc(a.how) + esc(levelText(a)))}
        ${on && ARTIFACT_LOG[id] ? row('LOG', esc(ARTIFACT_LOG[id])) : ''}</dl>
      ${on && id !== 'star-gazer' ? `<button type="button" class="ghost" id="holo-pin">${progress.showcase.includes(id) ? '★ ON MY PROFILE' : '☆ SHOW ON MY PROFILE'}</button>` : ''}
      <button type="button" class="ghost" id="holo-close">CLOSE</button>`;
    holo.hidden = false;
    document.getElementById('holo-close').addEventListener('click', closeHologram);
    document.getElementById('holo-close').focus();
    document.getElementById('holo-pin')?.addEventListener('click', e => {
      const list = progress.showcase.filter(x => x !== id);
      progress.showcase = progress.showcase.includes(id) ? list : [...list, id].slice(-3);   // up to three, newest stays
      saveProgress();
      e.target.textContent = progress.showcase.includes(id) ? '★ ON MY PROFILE' : '☆ SHOW ON MY PROFILE';
      renderHeaderRank();
    });
    requestAnimationFrame(drawHologram);
  }
  function closeHologram() { holo.hidden = true; holoId = null; }
  function drawHologram(now) {
    if (!holoId || holo.hidden || !galleryDialog.open) return;
    requestAnimationFrame(drawHologram);
    if (now - holoLast < 50) return;   // ~20 fps
    holoLast = now;
    const t = REDUCED_MOTION ? 1 : now / 1000, a = ACH.get(holoId), on = progress.ach[holoId];
    const ctx = holoCanvas.getContext('2d'), W = holoCanvas.width, H = holoCanvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#03060f';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0b1a2a';
    for (let x = 0; x < W; x += 8) ctx.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 1);
    const cx = W / 2, baseY = H - 12;
    ctx.fillStyle = 'rgba(80, 200, 255, 0.08)';   // the beam
    for (let y = 14; y < baseY; y++) {
      const half = 10 + (baseY - y) * 0.42;
      ctx.fillRect(Math.round(cx - half * (y - 14) / (baseY - 14) - 8), y, Math.round(2 * half * (y - 14) / (baseY - 14) + 16), 1);
    }
    const size = a.id === 'star-gazer' ? 24 : 16, off = document.createElement('canvas');
    off.width = off.height = size;
    const octx = off.getContext('2d');
    drawArt(octx, on ? trophyFor(a) : spaceLock, 0, 0, 1, t);
    octx.globalCompositeOperation = 'source-atop';   // the hologram's cyan light
    octx.fillStyle = on ? 'rgba(120, 220, 255, 0.35)' : 'rgba(120, 220, 255, 0.6)';
    octx.fillRect(0, 0, size, size);
    const scale = size === 24 ? 3 : 4, turn = REDUCED_MOTION ? 1 : Math.max(0.12, Math.abs(Math.cos(t * 1.2)));
    const w = size * scale * turn, h = size * scale, top = baseY - h - 6 + Math.round(Math.sin(t * 1.6) * 2);
    ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 9) * (noise(Math.floor(t * 6)) > 0.8 ? 1 : 0.2);
    ctx.drawImage(off, Math.round(cx - w / 2), top, Math.max(1, Math.round(w)), h);
    if (!REDUCED_MOTION && noise(Math.floor(t * 7)) > 0.9) {   // a glitch: a slice slips sideways
      const gy = top + Math.floor(noise(Math.floor(t * 13)) * h);
      ctx.drawImage(holoCanvas, 0, gy, W, 3, 4, gy, W, 3);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';   // scanlines and a sweeping bright line
    for (let y = 0; y < H; y += 2) ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = 'rgba(160, 240, 255, 0.22)';
    ctx.fillRect(0, Math.floor((t * 24) % H), W, 1);
    ctx.fillStyle = '#2b3566';   // the projector
    for (let x = -18; x <= 18; x++) ctx.fillRect(Math.round(cx + x), baseY + Math.round(Math.abs(x) / 9), 1, 4 - Math.round(Math.abs(x) / 9));
    ctx.fillStyle = Math.sin(t * 4) > 0 ? '#9fd8ff' : '#4a7fd6';
    for (let x = -12; x <= 12; x += 3) ctx.fillRect(Math.round(cx + x), baseY, 1, 1);
  }

  // ---- unlock fanfare (Web Audio, generated; on unless switched off in Settings)
  // Browsers keep audio asleep until the visitor clicks or types, and an achievement can arrive without one (a timer,
  // a passing comet). So the audio is woken on the first click or key, and a fanfare that arrives while it sleeps
  // waits for it instead of being lost or played late in a jumble.
  let audio = null;
  function audioContext() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
    return audio;
  }
  // One wake at a time: every sound that arrives while the audio sleeps waits on the same resume.
  let waking = null;
  function whenAwake(ctx) {
    if (ctx.state === 'running') return Promise.resolve();
    if (!waking) waking = ctx.resume().finally(() => { waking = null; });
    return waking;
  }
  function wakeAudio() {
    const ctx = (progress.sound || progress.clicks) && audioContext();
    if (ctx) whenAwake(ctx).catch(() => {});
  }
  for (const evt of ['pointerdown', 'keydown', 'touchend']) addEventListener(evt, wakeAudio, { capture: true, passive: true });
  // ---- the click sound: a soft 8-bit tick on every press of something that does something (a button, a link, a tab,
  // a setting, the map and the drawings), on unless switched off in Settings. A click is itself the gesture browsers
  // want before they play sound, so the audio wakes here if it slept (or was interrupted, as on a phone call). While it
  // wakes, presses wait as one click, never a burst; the end of a drag is not a press; and the press that switches the
  // sound off is silent (this listener runs before the setting's own, so it reads the box itself).
  const CLICKABLE = 'button, a[href], summary, select, input, [role="button"], [role="tab"], [role="option"], canvas';
  let pressFrom = null, clickWaiting = false;
  addEventListener('pointerdown', e => { pressFrom = [e.clientX, e.clientY]; }, { capture: true, passive: true });
  addEventListener('click', e => {
    const t = e.target;
    if (!(t instanceof Element) || !t.closest(CLICKABLE)) return;
    if (!(t.id === 'set-clicks' ? t.checked : progress.clicks)) return;
    if (e.detail > 0 && pressFrom && Math.hypot(e.clientX - pressFrom[0], e.clientY - pressFrom[1]) >= DRAG_PX) return;
    const ctx = audioContext();
    if (!ctx) return;
    if (ctx.state === 'running') { playClick(); return; }
    if (clickWaiting) return;
    clickWaiting = true;
    whenAwake(ctx).then(playClick, () => {}).finally(() => { clickWaiting = false; });
  }, { capture: true, passive: true });
  function playClick() {
    const ctx = audioContext();
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime;
      o.type = 'square';
      o.frequency.setValueAtTime(1400, at);
      o.frequency.exponentialRampToValueAtTime(700, at + 0.03);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.025, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
      o.connect(g).connect(ctx.destination);
      o.start(at);
      o.stop(at + 0.05);
    } catch { /* no audio in this browser */ }
  }
  function fanfare(tier) {
    if (!progress.sound) return;
    const ctx = audioContext();
    if (!ctx) return;
    if (ctx.state !== 'running') { whenAwake(ctx).then(() => playFanfare(tier), () => {}); return; }
    playFanfare(tier);
  }
  function playFanfare(tier) {
    const audio = audioContext();
    try {
      const notes = { common: [523, 659], rare: [523, 659, 784], epic: [523, 659, 784, 1047], secret: [392, 523, 698, 932, 1175],
                      legend: [262, 392, 523, 784, 1047, 1568] }[tier] || [523, 659];
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.09;
        o.type = 'square';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.06, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        o.connect(g).connect(audio.destination);
        o.start(at);
        o.stop(at + 0.18);
      });
    } catch { /* no audio in this browser */ }
  }

  // ---------------------------------------------------------------- interface: pixel icons, first-visit tour
  // Pixel icons replace the last emoji buttons (dice, gear, trophy). A three-step tour greets first-time
  // visitors (search, the map, the Galleria); it never runs under automated testing (navigator.webdriver)
  // unless the address asks for it (index.html?tour).
  const ICONS = {
    dice: put => {
      for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) {
        const edge = x === 1 || y === 1 || x === 10 || y === 10, corner = (x === 1 || x === 10) && (y === 1 || y === 10);
        if (!corner) put(x, y, edge ? '#9aa6b8' : '#eef2f8');
      }
      for (const [x, y] of [[3, 3], [7, 3], [5, 5], [3, 7], [7, 7]]) { put(x, y, '#151a2c'); put(x + 1, y, '#151a2c'); put(x, y + 1, '#151a2c'); put(x + 1, y + 1, '#151a2c'); }
    },
    gear: put => {
      discArt(put, 6, 6, 4.6, (dx, dy, f) => (f < 0.42 ? null : '#e6ecff'));
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        put(Math.round(5.5 + 5.2 * Math.cos(a)), Math.round(5.5 + 5.2 * Math.sin(a)), '#e6ecff');
      }
    },
    trophy: (put, t) => trophyArt('epic')((x, y, c) => put(x - 2, y - 2, c), t),
    sky: put => skyIcon(put, false),          // the background toggle (55-backdrop.js): a moon and a star
    skyPaused: put => skyIcon(put, true),     // ... dimmed, with pause bars
    antenna: put => {   // the thank-you button (49e-thanks.js): a Deep Space Network dish, as NASA uses to hear its spacecraft
      for (let y = 12; y < 15; y++) { put(5, y, '#9aa6b8'); put(6, y, '#6f7d96'); }   // the pedestal
      for (let x = 2; x < 10; x++) put(x, 15, '#6f7d96');
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {   // the dish face: an ellipse tilted to the upper right
        const dx = x + 0.5 - 6, dy = y + 0.5 - 8.5, u = (dx + dy) / Math.SQRT2, v = (dx - dy) / Math.SQRT2;
        const e = (u / 6.2) ** 2 + (v / 3.4) ** 2;
        if (e <= 1) put(x, y, e > 0.62 ? '#6f7d96' : v < -0.6 ? '#9aa6b8' : '#e6ecff');
      }
      put(7, 7, '#c9d2de'); put(8, 6, '#9aa6b8'); put(9, 5, '#9aa6b8'); put(10, 4, '#ffd34d');   // the feed on its strut
    },
    signal: put => {    // its blinking signal: two arcs from the feed
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 10.5, y - 4.5), a = Math.atan2(y - 4.5, x - 10.5) * 180 / Math.PI;
        if (a > -85 && a < -5 && (Math.abs(d - 2.5) < 0.5 || Math.abs(d - 4.4) < 0.5)) put(x, y, '#9fd8ff');
      }
    },
  };
  function skyIcon(put, paused) {
    for (let y = 1; y < 11; y++) for (let x = 0; x < 9; x++) {   // a crescent: a disc minus a smaller one
      if (Math.hypot(x - 4, y - 6) <= 4.3 && Math.hypot(x - 6.2, y - 4.6) > 3.4) put(x, y, paused ? '#8a7f55' : '#ffd34d');
    }
    const star = paused ? '#6f7d96' : '#e6ecff';
    put(9, 2, star); put(8, 2, star); put(10, 2, star); put(9, 1, star); put(9, 3, star);
    if (paused) for (let y = 6; y < 12; y++) { put(7, y, '#e6ecff'); put(8, y, '#e6ecff'); put(10, y, '#e6ecff'); put(11, y, '#e6ecff'); }
  }
  function paintIcons(root = document) {
    root.querySelectorAll('canvas[data-icon]').forEach(c => {
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ICONS[c.dataset.icon]((x, y, col) => { if (col && x >= 0 && y >= 0) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); } }, 1);
    });
  }
  const iconCanvas = (name, size = 12) => `<canvas class="icon" width="${size}" height="${size}" data-icon="${name}" aria-hidden="true"></canvas>`;

  // ---- first-visit tour
  const TOUR = [
    ['#query', 'SEARCH THE SKY', 'Type a star system (try Kepler-90) and press SCAN, or roll the dice for a surprise.'],
    ['#map', 'EVERY PIXEL IS A STAR', 'Click one, or use the arrow keys: each has planets or planet candidates found by Kepler.'],
    ['#open-gallery', 'YOUR GALLERIA', 'Easter eggs, achievements, predictions and settings live here. Happy hunting!'],
  ];
  let tourBox = null;
  function showTourStep(i) {
    document.querySelectorAll('.tour-target').forEach(el => el.classList.remove('tour-target'));
    if (i >= TOUR.length) { endTour(); return; }
    const [sel, head, text] = TOUR[i], target = document.querySelector(sel);
    if (!target) { endTour(); return; }
    target.classList.add('tour-target');
    target.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    tourBox = tourBox || Object.assign(document.createElement('div'), { className: 'tour', role: 'dialog' });
    tourBox.setAttribute('aria-label', 'Quick tour');
    tourBox.innerHTML = `<b>${esc(head)}</b><span>${esc(text)}</span>
      <span class="tour-buttons"><span class="tour-step">${i + 1} / ${TOUR.length}</span>
        <button type="button" class="ghost" data-tour="skip">SKIP</button>
        <button type="button" data-tour="next">${i === TOUR.length - 1 ? 'DONE' : 'NEXT'}</button></span>`;
    document.body.appendChild(tourBox);
    const r = target.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
    tourBox.style.width = `${w}px`;
    tourBox.style.left = `${Math.round(Math.min(Math.max(8, r.left + scrollX), scrollX + innerWidth - w - 8))}px`;
    tourBox.style.top = `${Math.round(r.bottom + scrollY + 10)}px`;
    tourBox.querySelector('[data-tour="next"]').addEventListener('click', () => showTourStep(i + 1));
    tourBox.querySelector('[data-tour="skip"]').addEventListener('click', endTour);
    if (document.activeElement === document.body) tourBox.querySelector('[data-tour="next"]').focus({ preventScroll: true });   // never steal the search box
  }
  function endTour() {
    document.querySelectorAll('.tour-target').forEach(el => el.classList.remove('tour-target'));
    tourBox?.remove();
    tourBox = null;
    progress.toured = true;
    saveProgress();
  }

  // ---- planets: hover labels on the system drawing (name and size)
  function planetAt(evt) {
    if (!scene || !scene.hits) return null;
    const r = sys.getBoundingClientRect(), x = (evt.clientX - r.left) * SW / r.width, y = (evt.clientY - r.top) * SH / r.height;
    let best = null, bestD = Infinity;
    for (const h of scene.hits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d <= h.r + 4 && d < bestD) { best = h; bestD = d; }
    }
    return best;
  }
  function drawHoverLabel() {   // from drawSystem, after the planets
    const h = scene && scene.hover && scene.hits && scene.hits.find(p => p.name === scene.hover);
    if (!h) return;
    const text = `${String(h.name).toUpperCase()}${h.radius != null ? ` ${fmt(h.radius, 1)}X EARTH` : ''}`;
    const w = textWidth(text) + 4, x = Math.round(Math.min(Math.max(1, h.x - w / 2), SW - w - 1)), y = Math.round(Math.max(1, h.y - h.r - 10));
    sctx.fillStyle = 'rgba(7, 11, 26, 0.85)';
    sctx.fillRect(x, y, w, 8);
    pixelText(sctx, text, x + 2, y + 2, '#ffd34d');
  }

  queueMicrotask(() => {
    paintIcons();
    const forced = /[?&]tour\b/.test(location.search);
    let busy = false;   // a visitor who starts typing or clicking right away doesn't get interrupted by the tour
    const mark = () => { busy = true; };
    addEventListener('keydown', mark, { once: true, capture: true });
    addEventListener('pointerdown', mark, { once: true, capture: true });
    if ((!progress.toured && !navigator.webdriver) || forced) setTimeout(() => { if ((forced || !busy) && !landingOpen()) showTourStep(0); }, forced ? 0 : 900);
  });

  // ---------------------------------------------------------------- connecting the pieces
  // A daily mystery star (a riddle built from a real system's data, the same for everyone on a given day),
  // "what's new" after each monthly data refresh, and the explorer card: your emblem, badges and stats as one
  // pixel picture to download. (Calls on the next-planets list: callCell, 48b-predictions.js.)
  const pad2 = n => String(n).padStart(2, '0');
  const localDay = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const DAILY_POOL = STARS.filter(s => s[COL.drawn] && s[COL.np] >= 2 && s[COL.kois] > 0);
  const dailyStar = (day = localDay()) => DAILY_POOL[Math.floor(hash('daily' + day) * DAILY_POOL.length)];

  function dailyClues(s) {
    const i = starIndex.get(s), [x, y] = home[i], tags = s[COL.tags];
    const clues = [`${s[COL.np]} worlds orbit this star.`];
    if (s[COL.dist] != null) clues.push(`Its light takes about ${fmt(Math.round(s[COL.dist] * LY_PER_PC / 100) * 100)} years to reach us.`);
    if (tags & TAGS.hz) clues.push('One of its worlds may sit in the habitable zone.');
    else if (tags & TAGS.earth) clues.push('One of its worlds is about the size of Earth.');
    else if (tags & TAGS.giant) clues.push('A giant planet lives here.');
    if (TAGS.twosuns && tags & TAGS.twosuns) clues.push('It has two suns.');
    if (tags & TAGS.tess) clues.push('TESS saw it again, years after Kepler.');
    const v = y < MH / 3 ? 'top' : y > 2 * MH / 3 ? 'bottom' : 'middle', h = x < MW / 3 ? 'left' : x > 2 * MW / 3 ? 'right' : 'centre';
    clues.push(`Look in the ${v === 'middle' && h === 'centre' ? 'middle' : `${v} ${h}`} of the map.`);
    return clues;
  }
  function dailyCard() {
    const s = dailyStar(), solved = progress.daily.last === localDay();
    if (!s) return '';
    return `<div class="daily-card${solved ? ' on' : ''}">
      <b>★ MYSTERY STAR OF THE DAY${progress.daily.streak > 1 ? ` · STREAK ${progress.daily.streak}` : ''}</b>
      ${solved ? `<span>Solved: it was <b>${esc(s[COL.name])}</b>. A new one appears tomorrow.</span>`
        : `<ul>${dailyClues(s).map(c => `<li>${esc(c)}</li>`).join('')}</ul><span>Find it and open it on the map.</span>`}</div>`;
  }
  function dailyCheck(s) {   // from systemOpened
    const today = localDay();
    if (s !== dailyStar(today) || progress.daily.last === today) return;
    const d = new Date();
    d.setDate(d.getDate() - 1);
    progress.daily.streak = progress.daily.last === localDay(d) ? progress.daily.streak + 1 : 1;
    progress.daily.last = today;
    saveProgress();
    toast('rank', 'MYSTERY SOLVED', `${s[COL.name]} was the star of the day.${progress.daily.streak > 1 ? ` Streak: ${progress.daily.streak} days.` : ''}`,
          null, BADGES['DAILY SKY'].art);
    achieve('daily');
    if (progress.daily.streak >= 7) achieve('streak');
  }

  // ---- what's new since your last visit (after a monthly data refresh)
  function whatsNew() {
    const before = progress.lastExport;
    if (before && before !== DATA.exported) {
      const rulings = Object.values(RULINGS.resolved).filter(r => r[1] > before);
      const mine = Object.keys(progress.calls).filter(k => RULINGS.resolved[k] && RULINGS.resolved[k][1] > before).length;
      const added = STARS.length - (progress.lastStars || STARS.length);
      const bits = rulings.length ? [`${plural(rulings.length, 'NASA ruling')} on candidates`] : [];
      if (added > 0) bits.push(`${plural(added, 'new system')} on the map`);
      if (mine) bits.push(`${mine} of your calls settled`);
      toast('badge', "WHAT'S NEW", `Fresh data from NASA (${niceDate(DATA.exported)})${bits.length ? `: ${bits.join(' · ')}` : ''}.`, null, ICONS.trophy);
    }
    if (progress.lastExport !== DATA.exported || progress.lastStars !== STARS.length) {
      progress.lastExport = DATA.exported;
      progress.lastStars = STARS.length;
      saveProgress();
    }
  }

  // ---- the explorer card (star card 2, docs/plans/EXPLORER_JOURNEY.md D): a 320 x 180 pixel picture, saved at 4x.
  // The rank, the progress, the rarest and newest finds, the record, the start date, the favourite world, the badges,
  // the showcase and the motto.
  // Only what the player has found: secrets appear only once earned. Card text uses the canvas font's letters only.
  const cardText = t => String(t).toUpperCase().replace(/[^A-Z0-9 .\-/?%:,]/g, '');
  function explorerCard() {
    const W = 320, H = 180, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d'), i = rankIndex(), st = profileStatus(), s = predictionStats();
    const n = st.earned, total = ACHIEVEMENTS.length, pct = Math.round(100 * n / total);
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 120; k++) { ctx.fillStyle = k % 7 ? '#1e2550' : '#4a5590'; ctx.fillRect(Math.floor(hash('sc' + k) * W), Math.floor(hash('sd' + k) * H), 1, 1); }
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(0, 0, W, 1); ctx.fillRect(0, H - 1, W, 1); ctx.fillRect(0, 0, 1, H); ctx.fillRect(W - 1, 0, 1, H);
    ctx.fillStyle = '#2a3366';
    ctx.fillRect(1, 16, W - 2, 1);
    pixelText(ctx, 'KEPLER STAR MAP', 8, 6, '#ffd34d');
    pixelText(ctx, 'EXPLORER CARD', W - 8 - textWidth('EXPLORER CARD'), 6, '#8a96c8');
    drawArt(ctx, rankArt(i), 8, 24, 3, 1);   // the emblem, 48 x 48
    const x = 66, line = (text, y, col = '#c8d0ff') => pixelText(ctx, cardText(text), x, y, col);
    line(rankName(i) + (progress.ach['star-gazer'] ? ' - STAR GAZER' : ''), 25, '#ffd34d');
    line(`${n} / ${total} ACHIEVEMENTS - ${pct}%`, 35);
    ctx.fillStyle = '#2a3366'; ctx.fillRect(x, 43, 160, 3);
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(x, 43, Math.round(160 * n / total), 3);
    const next = nextStage();
    if (next) line(`NEXT: ${next.stage.name} IN ${next.left} MORE`, 51, '#8a96c8');
    line(`RAREST: ${st.rarest ? st.rarest.title : 'NONE YET'}`, 63);
    line(`NEWEST: ${st.newest ? st.newest.title : 'NONE YET'}`, 72);
    line(`EASTER EGGS: ${EGGS.filter(e => progress.eggs[e.id]).length} / ${EGGS.length}`, 84);
    line(`STAR SYSTEMS SEEN: ${fmt(gazeCount())} / ${fmt(STARS.length)}`, 93);
    line(`CALLS: ${s.right} RIGHT OF ${s.right + s.wrong} SETTLED${s.waiting ? `, ${s.waiting} WAITING` : ''}`, 102);
    line(`EXPLORING SINCE ${st.since ? niceDate(st.since) : niceDate(localDay())}`, 111);
    if (progress.favoriteWorld) line(`FAVOURITE WORLD: ${progress.favoriteWorld}`, 120, '#ffd34d');
    const badges = earnedBadges(), shown = progress.showcase.filter(id => progress.ach[id]);
    if (badges.length) pixelText(ctx, 'BADGES', 8, 132, '#8a96c8');
    badges.forEach((g, k) => drawArt(ctx, BADGES[g].art, 8 + k * 18, 139, 1, 1));
    if (shown.length) pixelText(ctx, 'SHOWCASE', W - 8 - textWidth('SHOWCASE'), 132, '#8a96c8');
    shown.forEach((id, k) => drawArt(ctx, trophyFor(ACH.get(id)), W - 8 - 16 - k * 18, 139, 1, 1));
    const motto = cardText(progress.motto);
    if (motto) pixelText(ctx, motto, Math.round((W - textWidth(motto)) / 2), 159, '#c8d0ff');
    pixelText(ctx, cardText(niceDate(localDay())), W - 8 - textWidth(cardText(niceDate(localDay()))), H - 10, '#5a6a8a');
    pixelText(ctx, 'MED27-CODER.GITHUB.IO', 8, H - 10, '#5a6a8a');
    return c;
  }
  function shareCard() {   // DOWNLOAD MY EXPLORER CARD
    const c = explorerCard(), big = document.createElement('canvas');
    big.width = c.width * 4; big.height = c.height * 4;
    const b = big.getContext('2d');
    b.imageSmoothingEnabled = false;
    b.drawImage(c, 0, 0, big.width, big.height);
    const a = document.createElement('a');
    a.href = big.toDataURL('image/png');
    a.download = `kepler-explorer-card-${localDay()}.png`;
    a.click();
  }

  queueMicrotask(whatsNew);

  // ---------------------------------------------------------------- the antenna: a thank-you note, and the updates
  // The little dish on the left edge of the page (its pixel art: ICONS.antenna in 49c-ui.js) opens a note from the
  // site's maker, in two tabs: MESSAGE (the note, led by WHAT'S NEW IN VX when this browser hasn't seen the version)
  // and UPDATES (every transmission, newest first: TRANSMISSIONS in 00-version.js, each release's notes among them). A new version lights the dish up; opening it
  // marks the version as seen. Clicking outside the note closes it too.
  const SEEN_VERSION_KEY = 'starmap.seenVersion';
  const thanksDialog = document.getElementById('thanks');
  const thanksButton = document.getElementById('thanks-open');
  document.getElementById('site-version').textContent = `v${VERSION}`;
  function seenVersion() {
    try { return localStorage.getItem(SEEN_VERSION_KEY); } catch { return null; }
  }
  const versionIsNew = seenVersion() !== VERSION;
  function noteList(notes) {
    const ul = document.createElement('ul');
    for (const note of notes) {
      const li = document.createElement('li');
      li.textContent = note;
      ul.append(li);
    }
    return ul;
  }
  if (versionIsNew) {
    thanksButton.classList.add('news');
    thanksButton.title = `New in v${VERSION}: open the transmission`;
    document.getElementById('thanks-news-title').textContent = `WHAT'S NEW IN V${VERSION}`;
    document.getElementById('thanks-news-list').replaceWith(Object.assign(noteList(RELEASE_NOTES), { id: 'thanks-news-list' }));
  }
  const updatesList = document.getElementById('thanks-updates');
  for (const t of TRANSMISSIONS) {
    const li = document.createElement('li');
    li.dataset.category = t.category;
    const title = document.createElement('h3');
    title.textContent = t.title;
    const date = document.createElement('span');
    date.textContent = niceDate(t.date).toUpperCase();
    title.append(date);
    const meta = document.createElement('p');
    meta.className = 'tx-meta';
    meta.textContent = `${TRANSMISSION_KINDS[t.category]} · FROM ${t.from}`;
    li.append(title, meta, noteList(t.body));
    updatesList.append(li);
  }

  const thanksTabs = [['thanks-tab-msg', 'thanks-pane-msg'], ['thanks-tab-upd', 'thanks-pane-upd']]
    .map(([tab, pane]) => [document.getElementById(tab), document.getElementById(pane)]);
  function showThanksTab(which) {
    for (const [tab, pane] of thanksTabs) {
      const on = tab.id === which;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      pane.hidden = !on;
    }
  }
  thanksTabs.forEach(([tab], k) => {
    tab.addEventListener('click', () => showThanksTab(tab.id));
    tab.addEventListener('keydown', e => {   // arrow keys move between the tabs, as in the Galleria
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = thanksTabs[(k + (e.key === 'ArrowRight' ? 1 : thanksTabs.length - 1)) % thanksTabs.length][0];
      showThanksTab(next.id);
      next.focus();
    });
  });
  document.getElementById('thanks-news-all').addEventListener('click', () => showThanksTab('thanks-tab-upd'));

  thanksButton.addEventListener('click', () => {
    document.getElementById('thanks-news').hidden = !versionIsNew;
    showThanksTab('thanks-tab-msg');
    thanksDialog.showModal();
    thanksButton.classList.remove('news');
    thanksButton.title = 'Incoming transmission: a note from the maker';
    try { localStorage.setItem(SEEN_VERSION_KEY, VERSION); } catch { /* private window: the dish lights up again next visit */ }
  });
  document.getElementById('thanks-close').addEventListener('click', () => thanksDialog.close());
  thanksDialog.addEventListener('click', e => { if (e.target === thanksDialog) thanksDialog.close(); });

  // ---------------------------------------------------------------- landing page
  // The first screen planned in docs/plans/ACCOUNTS_AND_ACCESS.md (section 9), second version
  // (docs/plans/PLATFORM_HARDENING.md section 1): the journey in four steps, the visitor's own numbers, what an account
  // will save and how it is protected. Guest first; SIGN IN / CREATE ACCOUNT at the top right say accounts are not open
  // yet. The landing itself holds no form and sends nothing.
  // LC-002 (docs/plans/LANDING_CAMPSITE.md): the first screen is the observer's camp (49l-campsite.js), with START
  // EXPLORING as the one main action and SIGN IN / CREATE ACCOUNT small at the top right; the rest follows below.
  // LC-005: it opens by itself on a first visit and after an hour away (the quick tour follows a new visitor's first one);
  // ?landing opens it under tests.
  // Every claim on it must stay literally true of what is built.

  Object.assign(ICONS, {
    sync: put => {   // two arrows chasing round a circle
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 5.5), a = Math.atan2(y - 5.5, x - 5.5);
        if (Math.abs(d - 4.2) < 0.75 && Math.abs(Math.sin(a)) > 0.32) put(x, y, '#4fd17a');
      }
      for (const [x, y] of [[8, 4], [9, 3], [10, 4], [3, 7], [2, 8], [1, 7]]) put(x, y, '#4fd17a');
    },
    lock: put => {
      for (let y = 1; y < 6; y++) for (let x = 3; x < 9; x++) {
        if ((x === 3 || x === 8) && y > 1 || y === 1 && x > 3 && x < 8) put(x, y, '#9aa6d6');
      }
      for (let y = 5; y < 11; y++) for (let x = 2; x < 10; x++) put(x, y, y === 5 || y === 10 ? '#b8901a' : '#ffd34d');
      put(5, 7, '#070b1a'); put(6, 7, '#070b1a'); put(5, 8, '#070b1a'); put(6, 8, '#070b1a');
    },
    shield: put => {
      for (let y = 1; y < 11; y++) {
        const half = y < 6 ? 4 : Math.max(0, 9 - y);
        for (let x = 6 - half - 1; x <= 5 + half; x++) put(x, y, Math.abs(x - 5.5) > half - 0.5 || y === 1 ? '#9fd8ff' : '#2a6fb8');
      }
      for (const [x, y] of [[4, 5], [5, 6], [6, 5], [7, 4]]) put(x, y, '#e6ecff');   // a tick
    },
    key: put => {
      for (let y = 2; y < 7; y++) for (let x = 1; x < 6; x++) if (Math.hypot(x - 3, y - 4) < 2.6 && Math.hypot(x - 3, y - 4) > 1) put(x, y, '#ffd34d');
      for (let x = 5; x < 11; x++) put(x, 4, '#ffd34d');
      put(8, 5, '#ffd34d'); put(8, 6, '#ffd34d'); put(10, 5, '#ffd34d');
    },
    hourglass: put => {
      for (let y = 1; y < 11; y++) {
        const w = Math.abs(y - 5.5) - 0.5;
        for (let x = Math.round(5.5 - w); x <= Math.round(5.5 + w) - 1; x++) put(x, y, y === 1 || y === 10 ? '#9aa6d6' : y > 6 ? '#ffd34d' : '#e6ecff');
      }
    },
    export: put => {   // an arrow into a tray: download your progress
      for (let y = 1; y < 7; y++) { put(5, y, '#e6ecff'); put(6, y, '#e6ecff'); }
      for (const [x, y] of [[3, 5], [4, 6], [7, 6], [8, 5], [5, 7], [6, 7]]) put(x, y, '#e6ecff');
      for (let x = 1; x < 11; x++) put(x, 10, '#9aa6d6');
      put(1, 8, '#9aa6d6'); put(1, 9, '#9aa6d6'); put(10, 8, '#9aa6d6'); put(10, 9, '#9aa6d6');
    },
    planet: put => {   // a ringed world: explore
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 5.5);
        if (d < 3.6) put(x, y, x + y < 9 ? '#9fd8ff' : '#2a6fb8');
      }
      for (let x = 0; x < 12; x++) { const y = Math.round(6.5 - (x - 5.5) * 0.35); if (Math.abs(x - 5.5) > 2.5) put(x, y, '#ffd34d'); }
    },
    crystal: put => {   // a crystal ball on its stand: predictions
      for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 4.5);
        if (d < 4.2) put(x, y, d > 3.3 ? '#b56cff' : x < 5 && y < 4 ? '#e6ecff' : '#6b3fb8');
      }
      for (let x = 3; x < 9; x++) { put(x, 9, '#b8901a'); put(x, 10, '#ffd34d'); }
      put(7, 3, '#ffd34d');   // a star inside
    },
    book: put => {   // an open logbook: the Captain's Log
      for (let y = 2; y < 10; y++) for (let x = 1; x < 11; x++) put(x, y, x === 5 || x === 6 ? '#b8901a' : '#e6ecff');
      for (const y of [4, 6, 8]) { put(2, y, '#9aa6d6'); put(3, y, '#9aa6d6'); put(8, y, '#9aa6d6'); put(9, y, '#9aa6d6'); }
      for (let x = 1; x < 11; x++) put(x, 10, '#9aa6d6');
    },
    guide: put => {   // Star Gazer, the site's AI, as a small telescope on its tripod
      for (let i = 0; i < 9; i++) { put(3 + i, 8 - Math.floor(i * 0.6), '#e6ecff'); put(3 + i, 9 - Math.floor(i * 0.6), '#9aa6d6'); }
      put(12, 2, '#ffd34d'); put(12, 3, '#ffd34d'); put(13, 2, '#fff3b0');   // the lens catching starlight
      for (let y = 10; y < 15; y++) { put(7 - (y - 10), y, '#6f7d96'); put(7 + (y - 10), y, '#6f7d96'); put(7, y, '#6f7d96'); }
      put(2, 1, '#ffd34d'); put(14, 6, '#e6ecff');
    },
  });

  const LANDING_SAVED = ['Achievements, and the day you earned each', 'Easter eggs found', 'Systems saved and visited',
    'Stars you have looked at', 'Your planet-or-not calls', 'Trophies and your showcase', 'The daily mystery streak',
    'The astronaut\'s outfits', 'Sky events caught', 'Settings: sound, pop-ups, background, the score switch',
    'Your explorer name, and an emblem as your picture if you pick one',
    'Your email, only to sign in, verify the account and reset a forgotten password'];
  const LANDING_NOT_SAVED = ['No real name', 'No location', 'No analytics or tracking', 'No ads', 'Nothing is ever sold',
    'Your email is never shown to other explorers'];
  const LANDING_FEATURES = [   // the journey in four steps
    ['planet', 'EXPLORE WORLDS', 'Every star Kepler watched for planets, 3,600+ systems, each with its planets in pixel art.'],
    ['crystal', 'MAKE PREDICTIONS', 'Call a candidate PLANET or NOT A PLANET before NASA rules on it, and see who was right.'],
    ['trophy', 'EARN ACHIEVEMENTS', 'Achievements, ranks, trophies and hidden easter eggs to find across the map.'],
    ['book', 'YOUR CAPTAIN\'S LOG', 'Your journey kept day by day: every find, every call, every first.'],
  ];
  const LANDING_CARDS = [   // every claim literally true today; cloud sync says COMING until it is online
    ['export', 'YOUR EXPLORER ARCHIVE', 'Download everything you have found as one file, any time, and load it in another browser.'],
    ['shield', 'NO ADS, NO TRACKING', 'Your progress stays in this browser. Nothing about you is collected or sold.'],
    ['sync', 'CLOUD SYNC · COMING', 'Join the Explorer Registry to carry your progress to any browser. Not open yet.'],
  ];
  const LANDING_PROTECTION = [
    ['lock', 'ENCRYPTED IN TRANSIT', 'Every request travels over HTTPS.'],
    ['key', 'PASSWORDS NEVER SEEN', 'The sign-in service keeps only a scrambled form of your password. Nobody can read it.'],
    ['shield', 'ONLY YOU', 'Server rules let an account read and change its own progress and nothing else.'],
    ['hourglass', 'LIMITS', 'Repeated wrong passwords are slowed down, and saves and sign-ups are rate-limited.'],
  ];

  const landingCards = list => list.map(([icon, head, text]) =>
    `<div class="landing-card">${iconCanvas(icon, 12)}<b>${esc(head)}</b><span>${esc(text)}</span></div>`).join('');

  // "Your explorer so far", from this browser's own progress: a first visit shows the starting point.
  function landingStats() {
    const calls = predictionStats(), systems = progress.systems.length;
    const stat = (value, label) => `<div class="landing-stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
    const fresh = !Object.keys(progress.ach).length && !systems;
    return `<div class="landing-you">
        <canvas width="16" height="16" data-stage="${rankIndex()}" aria-hidden="true"></canvas>
        <p><b>${esc(rankName())}</b><span>${fresh ? 'Every explorer starts as stardust. Open a star system to begin.'
          : 'Your rank so far, kept in this browser.'}</span></p>
      </div>
      <div class="landing-stats">
        ${stat(`${ACHIEVEMENTS.filter(a => progress.ach[a.id]).length} / ${ACHIEVEMENTS.length}`, 'ACHIEVEMENTS')}
        ${stat(`${EGGS.filter(e => progress.eggs[e.id]).length} / ${EGGS.length}`, 'EASTER EGGS')}
        ${stat(systems >= 200 ? '200+' : String(systems), 'SYSTEMS EXPLORED')}
        ${stat(`${calls.right} / ${calls.right + calls.wrong}`, `CALLS RIGHT${calls.waiting ? ` · ${calls.waiting} WAITING` : ''}`)}
      </div>`;
  }

  // The trophy shelf: the showcase trophies the explorer pinned (up to three), their badges and their latest
  // achievements. Each opens its place in the Galleria; nothing here is a secret the explorer has not earned.
  function landingShelf() {
    const showcase = progress.showcase.filter(id => progress.ach[id] && ACH.has(id)), badges = earnedBadges();
    const latest = ACHIEVEMENTS.filter(a => progress.ach[a.id] && a.id !== 'star-gazer')
      .sort((a, b) => String(progress.ach[b.id]).localeCompare(String(progress.ach[a.id]))).slice(0, 5);
    if (!latest.length) return '';
    const trophy = a => `<button type="button" class="landing-trophy" data-landing="trophy" data-id="${esc(a.id)}"
        title="${esc(a.title)}"><canvas width="16" height="16" data-trophy="${esc(a.id)}" aria-hidden="true"></canvas>
        <span>${esc(a.title)}</span></button>`;
    return `<h3 class="landing-h">MY SHOWCASE</h3>
      <div class="landing-shelf">${showcase.length ? showcase.map(id => trophy(ACH.get(id))).join('')
        : '<p class="landing-small">Pin up to three trophies: open one in the Galleria and choose SHOW ON MY PROFILE.</p>'}</div>
      ${badges.length ? `<h3 class="landing-h">BADGES</h3><div class="landing-shelf">${badges.map(g =>
        `<canvas width="16" height="16" data-badge="${esc(g)}" title="${esc(BADGES[g].name)}"></canvas>`).join('')}</div>` : ''}
      <h3 class="landing-h">LATEST ACHIEVEMENTS</h3>
      <div class="landing-shelf">${latest.map(trophy).join('')}</div>
      <button type="button" class="ghost landing-all" data-landing="achievements">ALL MY ACHIEVEMENTS</button>`;
  }

  // From the landing to the Galleria: its achievements, or one trophy's hologram.
  function openFromLanding(id) {
    closeLanding();
    detailEgg = null;
    galleryDialog.showModal();
    showTab('ach');
    if (id) openHologram(id);
  }

  function landingMarkup() {
    return `<div class="landing-camp">
      <canvas class="landing-scene" width="${CAMP_W}" height="${CAMP_H}" aria-hidden="true"></canvas>
      <nav class="landing-top" aria-label="Account">
        <button type="button" class="ghost" data-landing="app" aria-expanded="false" aria-controls="landing-app-panel">GET THE APP</button>
        <button type="button" class="ghost" data-landing="signin" disabled title="Accounts open in a later version">SIGN IN</button>
        <button type="button" class="ghost" data-landing="signup" disabled title="Accounts open in a later version">CREATE ACCOUNT</button>
      </nav>
      <section class="landing-hero">
        <p class="landing-kicker">NASA KEPLER MISSION · 3,600+ STARS</p>
        <h1 id="landing-title">KEPLER STAR MAP</h1>
        <p class="landing-tagline">Explore 3,600+ worlds from NASA's Kepler mission.</p>
        <div class="landing-actions">
          <button type="button" data-landing="play">START EXPLORING</button>
        </div>
        <p class="landing-note">Playing as a guest: your progress is kept in this browser. Accounts open in a later version.</p>
        <div class="landing-app app-panel" id="landing-app-panel" hidden></div>
        <p class="landing-msg" role="status"></p>
      </section>
    </div>
    <div class="landing-inner">
      <aside class="landing-guide" aria-label="Star Gazer, your guide">
        ${iconCanvas('guide', 16)}
        <p><b>STAR GAZER</b><span>New here? I can show you around the map in three quick steps.</span></p>
        <button type="button" class="ghost" data-landing="tour">QUICK TOUR</button>
      </aside>
      <section>
        <h2>YOUR JOURNEY</h2>
        <div class="landing-cards landing-four">${landingCards(LANDING_FEATURES)}</div>
      </section>
      <section class="landing-so-far">
        <h2>YOUR EXPLORER SO FAR</h2>
        ${landingStats()}
        ${landingShelf()}
      </section>
      <section>
        <h2>WHY IT EXISTS</h2>
        <p>Every star NASA's Kepler telescope watched for planets, with its confirmed planets and its candidates, drawn
          as a map you can explore. Star Gazer, the AI behind the map, reads each signal and predicts which candidates
          are real planets. Explore, collect easter eggs, and see whether your calls beat the AI's.</p>
      </section>
      <section>
        <h2>YOUR DISCOVERIES BELONG TO YOU</h2>
        <div class="landing-cards">${landingCards(LANDING_CARDS)}</div>
      </section>
      <section class="landing-lists">
        <div><h2>WHAT AN ACCOUNT WILL SAVE</h2><ul class="landing-saved">${LANDING_SAVED.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
        <div><h2>WHAT IS NOT SAVED</h2><ul class="landing-not">${LANDING_NOT_SAVED.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
          <p class="landing-small">The hosting provider keeps its own standard server logs, under its own privacy
            policy.</p></div>
      </section>
      <section>
        <h2>HOW ACCOUNTS ARE PROTECTED</h2>
        <div class="landing-cards">${landingCards(LANDING_PROTECTION)}</div>
      </section>
      <p class="landing-preview">COMING · the Explorer Registry is being built and tested, and opens in a later version.</p>
    </div>`;
  }

  function showLanding() {
    if (document.getElementById('landing')) return;
    const box = Object.assign(document.createElement('div'), { id: 'landing', className: 'landing' });
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'landing-title');
    box.innerHTML = landingMarkup();
    document.body.appendChild(box);
    document.body.classList.add('landing-open');
    // A modal: the page underneath is out of reach (Tab, screen readers) until the camp closes.
    landingInert = [...document.body.children].filter(el => el !== box && !el.inert);
    landingInert.forEach(el => { el.inert = true; });
    drawCampsite(box.querySelector('.landing-scene'));   // the first frame at once; the loop animates it (LC-003)
    wake();
    paintIcons(box);
    paintRankArt(box);
    box.addEventListener('click', e => {
      const btn = e.target.closest('[data-landing]'), act = btn?.dataset.landing;
      if (act === 'trophy' || act === 'achievements') openFromLanding(act === 'trophy' ? btn.dataset.id : null);
      else if (act === 'play') startCampTilt(closeLanding);   // LC-004: the camera tilts up into the sky, then the map
      else if (act === 'tour') { closeLanding(); showTourStep(0); }
      else if (act === 'signin' || act === 'signup') landingAccount(box);
      else if (act === 'app') {   // 49o-app.js: IPHONE or ANDROID, and how to install it
        appPanelToggle(btn, box.querySelector('.landing-app'));
      }
    });
    box.addEventListener('keydown', e => { if (e.key === 'Escape') closeLanding(); });
    box.querySelector('.landing-hero [data-landing="play"]').focus({ preventScroll: true });
  }

  // SIGN IN and CREATE ACCOUNT: accounts are not open yet, so a plain note (the cloud-prototype branch opens its
  // account dialog here instead).
  function landingAccount(box) {
    const msg = box.querySelector('.landing-hero .landing-msg');
    msg.textContent = 'Accounts are not open yet. Play as a guest: your progress is kept in this browser.';
  }

  function closeLanding() {
    campTilt = null;
    if (!landingOpen()) return;
    document.getElementById('landing').remove();
    document.body.classList.remove('landing-open');
    landingInert.forEach(el => { el.inert = false; });
    landingInert = [];
    document.getElementById('query')?.focus({ preventScroll: true });
    if (landingFirstVisit && !progress.toured && !tourBox) setTimeout(() => { if (!tourBox) showTourStep(0); }, 400);   // LC-005: then the tour
    landingFirstVisit = false;
  }

  const landingOpen = () => !!document.getElementById('landing');
  let landingInert = [];   // what showLanding made inert, given back by closeLanding

  // The camp opens on a first visit, whatever link brought the explorer here, and again once they have been away an hour
  // (17 Dec 2026, the owner's choice; it opened on every visit from 14 Dec): a refresh or a quick return goes straight
  // to the map. "Away" is an hour with no press, key or scroll, in any tab (the time is kept in localStorage); a tab
  // left open that long shows the camp when the explorer comes back to it. It lies over the page, so a shared link
  // (#system or another ?switch) is waiting underneath when they start exploring. Never under automated testing unless a
  // test asks: ?landing always opens it, ?landingrule applies this rule. The quick tour still follows only a new
  // visitor's first camp (LC-005: nothing found yet, tour not taken).
  let landingFirstVisit = false;
  function isFirstVisit() {
    return !progress.toured && !Object.keys(progress.ach).length && !progress.systems.length
      && !location.hash && !location.search && !navigator.webdriver;
  }

  const ACTIVE_KEY = 'starmap.lastActive', LANDING_AWAY = 60 * 60 * 1000;
  function landingDue() {   // never here before, or away for an hour
    let last = 0;
    try { last = Number(localStorage.getItem(ACTIVE_KEY)) || 0; } catch { /* storage blocked: treat as new */ }
    return Date.now() - last > LANDING_AWAY;
  }
  let activeWritten = 0;
  function markActive() {   // at most every 30 seconds
    if (Date.now() - activeWritten < 30_000) return;
    activeWritten = Date.now();
    try { localStorage.setItem(ACTIVE_KEY, String(activeWritten)); } catch { /* storage blocked */ }
  }
  const landingRule = !navigator.webdriver || /[?&]landingrule\b/.test(location.search);
  function landingIfAway() {   // only presses and loads count as being here; this check never does
    if (landingRule && !landingOpen() && !document.hidden && landingDue()) showLanding();
  }
  queueMicrotask(() => {
    landingFirstVisit = isFirstVisit();
    if (/[?&]landing\b/.test(location.search)) { showLanding(); markActive(); }
    else landingIfAway();
    if (!landingRule) return;
    markActive();   // this visit counts
    for (const evt of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(evt, markActive, { capture: true, passive: true });
    document.addEventListener('visibilitychange', landingIfAway);   // back to a tab left open
    setInterval(landingIfAway, 60_000);   // an open, visible tab left alone for an hour
  });

  // Settings: OPEN THE WELCOME SCREEN brings the camp back at any time, with the explorer's trophies.
  document.getElementById('set-welcome').addEventListener('click', () => { galleryDialog.close(); showLanding(); });

  // ---------------------------------------------------------------- Captain's Log (the LOG tab)
  // The explorer's journal, built only from the dates the game already keeps (docs/plans/EXPLORER_JOURNEY.md B):
  // achievements and easter eggs found, calls made and settled by NASA, the last daily mystery solved. Newest
  // first. Nothing new is saved, and nothing appears for what hasn't been found, so the log can't spoil anything.
  // The DISCOVERY TIMELINE is a view of the same log with the firsts only.
  function logEntries() {   // [{ date, kind, title, text, first }], newest first
    const out = [];
    for (const [id, date] of Object.entries(progress.ach)) {
      const a = ACH.get(id);
      if (a) out.push({ date, kind: 'ACHIEVEMENT', title: a.title, text: a.how, firsts: ['ach'] });
    }
    for (const [id, date] of Object.entries(progress.eggs)) {
      const e = EGG.get(id);
      if (e) out.push({ date, kind: 'EASTER EGG', title: e.name.toUpperCase(), text: `Found: ${e.toast}.`, firsts: ['egg'], go: { q: e.query } });
    }
    for (const [koi, c] of Object.entries(progress.calls)) {
      if (!Array.isArray(c) || !CALL_WORD[c[0]] || !DATE.test(String(c[1]))) continue;
      const sg = CALL_WORD[c[2]];
      out.push({ date: c[1], kind: 'CALL', title: `${koi}: ${CALL_WORD[c[0]]}`,
                 text: `${c[3] ? `In ${c[3]}. ` : ''}${sg ? `Star Gazer said ${sg}.` : 'Your own call.'}`, firsts: ['call'],
                 go: c[3] ? { system: c[3] } : null });
      const o = callOutcome(koi);
      if (o.state === 'right' || o.state === 'wrong') {
        const days = Math.round((Date.parse(o.date) - Date.parse(c[1])) / 86_400_000);
        out.push({ date: o.date, kind: 'NASA RULED', title: `${koi}: ${o.ruling === 'confirmed' ? 'A PLANET' : 'NOT A PLANET'}`,
                   text: `${o.state === 'right' ? 'You called it' : 'Not this time'}, after ${days} day${days === 1 ? '' : 's'} of waiting.`,
                   firsts: o.state === 'right' ? ['settled', 'right'] : ['settled'],
                   go: c[3] ? { system: c[3] } : null });
      }
    }
    // milestones that the saved dates can prove: the 10th, 50th and 100th call (stars seen carry no dates)
    const callDates = Object.values(progress.calls).filter(c => Array.isArray(c) && CALL_WORD[c[0]] && DATE.test(String(c[1])))
      .map(c => c[1]).sort();
    for (const n of CALL_MILESTONES) {
      if (callDates.length >= n) out.push({ date: callDates[n - 1], kind: 'MILESTONE', title: `${n} CALLS MADE`,
                                            text: `Your ${n}th call on a candidate.`, firsts: [] });
    }
    if (DATE.test(progress.daily.last)) {
      out.push({ date: progress.daily.last, kind: 'MYSTERY STAR', title: 'MYSTERY STAR SOLVED',
                 text: progress.daily.streak > 1 ? `A streak of ${progress.daily.streak} days.` : 'The star of the day.', firsts: [] });
    }
    // the order things happened on one day is not kept, so a day's entries go by kind, then title
    out.sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
    const seen = new Set();   // the oldest entry of each group is a first (a correct call's most telling word wins)
    for (let i = out.length - 1; i >= 0; i--) {
      for (const key of out[i].firsts) if (!seen.has(key)) { seen.add(key); out[i].first = FIRST_WORD[key]; }
    }
    return out;
  }
  const CALL_MILESTONES = [10, 50, 100];
  const FIRST_WORD = { ach: 'FIRST ACHIEVEMENT', egg: 'FIRST EASTER EGG', call: 'FIRST CALL',
                       settled: 'FIRST CALL SETTLED', right: 'FIRST CORRECT CALL' };

  let logFirstsOnly = false;
  function renderLog() {
    const pane = document.getElementById('pane-log');
    const all = logEntries(), shown = logFirstsOnly ? all.filter(e => e.first) : all;
    pane.innerHTML = `
      <p class="gallery-progress"><b>${all.length}</b> ENTRIES · CAPTAIN'S LOG
        <button type="button" class="ghost" id="log-firsts" aria-pressed="${logFirstsOnly}">${logFirstsOnly ? 'SHOW EVERYTHING' : 'DISCOVERY TIMELINE'}</button></p>
      <p class="note">A timeline of your discoveries, predictions and milestones, newest first.</p>
      ${shown.length ? `<ol class="log">${shown.map(e => `<li class="log-entry">
          <span class="log-date">${esc(niceDate(e.date))}</span>
          <span class="log-kind">${esc(e.kind)}${e.first ? ` · ★ ${esc(e.first)}` : ''}</span>
          ${e.go ? `<button type="button" class="linkish log-title log-go" data-q="${esc(e.go.q || '')}"
            data-system="${esc(e.go.system || '')}" aria-label="Open ${esc(e.title)}">${esc(e.title)}</button>`
            : `<b class="log-title">${esc(e.title)}</b>`}
          <span class="log-text">${esc(e.text)}</span></li>`).join('')}</ol>`
        : '<p class="status">Every explorer has a first step. Your discoveries, achievements, predictions and milestones will be recorded here as your journey unfolds. Start exploring to build your log.</p>'}`;
    pane.querySelector('#log-firsts').addEventListener('click', () => { logFirstsOnly = !logFirstsOnly; renderLog(); });
    // an entry that names a world opens it (NAV-008): a call's system, a found egg's own search
    pane.querySelectorAll('.log-go').forEach(b => b.addEventListener('click', () => {
      galleryDialog.close();
      const star = b.dataset.system && byName.get(b.dataset.system.toLowerCase());
      if (star) { choose(star); return; }
      if (!b.dataset.q) return;
      input.value = b.dataset.q;
      lookup(b.dataset.q);
      revealPick();
    }));
  }

  // ---------------------------------------------------------------- the explorer profile (the rank in the header opens it)
  // docs/plans/EXPLORER_JOURNEY.md D and D2: progress first, icons second. The header keeps "who am I, how far
  // along": the rank emblem, its name, the bar, the count and the percentage; the badges and showcase trophies move
  // here. The profile's status panel says what was earned last, the rarest find (by the game's own tiers: there are
  // no player statistics), the closest achievement that isn't secret (so no spoilers) and the collection focus; then
  // a bar for each group of achievements, where unfound secrets show only as "+ ?". The explorer's identity: a
  // favourite world (the ☆ beside each planet in a system's table) and an optional motto, both on the card. The
  // pace row (KF-014, explorerStats) counts days and finds from the dated parts of the progress only.

  const TIER_RANK = { common: 0, rare: 1, epic: 2, secret: 3, legend: 4 };

  function achievementGroups() {   // [{ name, earned, open, hidden }]: open = not secret; hidden = unfound secrets
    const groups = new Map();
    for (const a of ACHIEVEMENTS) {
      if (a.id === 'star-gazer') continue;   // the final mission has its own card
      const g = groups.get(a.g) || { name: a.g, earned: 0, open: 0, hidden: 0 };
      const on = Boolean(progress.ach[a.id]);
      if (on) g.earned++;
      if (!a.secret || on) g.open++;
      else g.hidden++;
      groups.set(a.g, g);
    }
    return [...groups.values()];
  }

  function suggestedNext() {   // the unearned, non-secret achievement to try next: the next step of one already earned
    // (48e-achievement-meta.js) first, then the one closest to done (a counted one first)
    const chained = new Set([...ACH_META].filter(([id]) => progress.ach[id]).flatMap(([, m]) => m.next));
    let best = null, bestScore = -1;
    for (const a of ACHIEVEMENTS) {
      if (progress.ach[a.id] || a.secret || a.id === 'star-gazer') continue;   // the final mission is the mountain, not a next step
      const p = achProgress(a), score = (chained.has(a.id) ? 1 : 0) + (p && p[1] ? p[0] / p[1] : 0) / 2;
      if (score > bestScore) { best = { a, p }; bestScore = score; }
    }
    return best;
  }

  // KF-014: the explorer's pace, from the dated parts of the saved progress only (nothing leaves the browser).
  // Systems and stars carry no dates, so "per day" for them is over the days since the first find.
  function explorerStats(now = Date.now()) {
    const finds = [...Object.values(progress.ach), ...Object.values(progress.eggs)].filter(d => DATE.test(String(d)));
    const days = new Set([...finds, ...progress.astroDays,
                          ...Object.values(progress.calls).map(c => (Array.isArray(c) ? c[1] : '')),
                          progress.daily.last].filter(d => DATE.test(String(d))));
    const first = [...days].sort()[0];
    const span = first ? Math.max(1, Math.floor((now - Date.parse(first)) / 86_400_000) + 1) : 0;
    const tally = {};
    for (const a of ACHIEVEMENTS) if (progress.ach[a.id] && a.id !== 'star-gazer') tally[a.g] = (tally[a.g] || 0) + 1;
    const favourite = Object.entries(tally).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
    return { activeDays: days.size, span, finds: finds.length,
             perActiveDay: days.size ? finds.length / days.size : 0,
             last30: finds.filter(d => now - Date.parse(d) <= 30 * 86_400_000).length,
             starsPerDay: span ? gazeCount() / span : 0, favourite: favourite ? favourite[0] : '' };
  }

  function profileStatus() {
    const earned = ACHIEVEMENTS.filter(a => progress.ach[a.id]);
    const byDate = [...earned].sort((x, y) => progress.ach[y.id].localeCompare(progress.ach[x.id]) || x.title.localeCompare(y.title));
    const rarest = [...earned].sort((x, y) => TIER_RANK[y.tier] - TIER_RANK[x.tier]
      || progress.ach[x.id].localeCompare(progress.ach[y.id]))[0] || null;
    // the focus: the group earned most in the last 30 days of play, or over all time
    const last = byDate[0] ? Date.parse(progress.ach[byDate[0].id]) : 0, tally = {};
    for (const a of earned) if (a.id !== 'star-gazer' && last - Date.parse(progress.ach[a.id]) <= 30 * 86_400_000) tally[a.g] = (tally[a.g] || 0) + 1;
    const focus = Object.entries(tally).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
    const dates = [...Object.values(progress.ach), ...Object.values(progress.eggs),
                   ...Object.values(progress.calls).map(c => (Array.isArray(c) ? c[1] : ''))].filter(d => DATE.test(String(d)));
    return { earned: earned.length, newest: byDate[0] || null, rarest, next: suggestedNext(), focus: focus ? focus[0] : '',
             since: dates.sort()[0] || '' };
  }

  function renderProfile() {
    const pane = document.getElementById('pane-profile');
    const i = rankIndex(), st = profileStatus(), total = ACHIEVEMENTS.length, pct = Math.round(100 * st.earned / total);
    const next = nextStage(), ps = predictionStats(), badges = earnedBadges(), xs = explorerStats();
    const showcase = progress.showcase.filter(id => progress.ach[id]);
    const tile = (value, label) => `<div class="dash-tile"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
    const nextText = st.next ? st.next.a.title + (st.next.p ? ` · ${st.next.p[0]} / ${st.next.p[1]}` : '') : 'NOTHING LEFT IN SIGHT';
    pane.innerHTML = `
      <div class="profile-head">
        <canvas width="16" height="16" data-stage="${i}" class="profile-emblem" aria-hidden="true"></canvas>
        <div class="profile-rank">
          <b>${esc(rankName(i))}</b>
          <span class="profile-track" aria-hidden="true"><span class="profile-bar"></span></span>
          <span>${st.earned} / ${total} ACHIEVEMENTS · ${pct}%</span>
          <span class="note">${esc(STAGES[i].about)}${next ? ` Next: ${esc(next.stage.name)} in ${esc(plural(next.left, 'achievement'))}.` : ''}</span>
        </div>
      </div>
      <div class="profile-identity">
        <p><span class="profile-label">FAVOURITE WORLD</span> <b>${progress.favoriteWorld ? esc(progress.favoriteWorld) : 'NONE YET'}</b>
          <span class="note">${progress.favoriteWorld ? '' : 'Pick one with the ☆ beside any planet in a system\'s table.'}</span></p>
        <label class="profile-label" for="profile-motto">MOTTO</label>
        <input id="profile-motto" type="text" maxlength="40" spellcheck="false" autocomplete="off"
          placeholder="Every star has a story." value="${esc(progress.motto)}">
        <span class="note" id="profile-motto-note">Optional: letters, digits, spaces and . , - / ? % :</span>
      </div>
      <div class="dash" aria-label="Your status">
        ${tile(st.newest ? st.newest.title : 'NONE YET', 'NEWEST')}
        ${tile(st.rarest ? st.rarest.title : 'NONE YET', st.rarest ? `RAREST · ${TIERS[st.rarest.tier].name}` : 'RAREST')}
        ${tile(nextText, 'SUGGESTED NEXT')}
        ${tile(st.focus || 'NONE YET', 'COLLECTION FOCUS')}
      </div>
      <div class="dash" aria-label="Your journey">
        ${tile(String(progress.systems.length), 'SYSTEMS OPENED')}
        ${tile(`${fmt(gazeCount())} / ${fmt(gazeTotal())}`, 'STARS SEEN')}
        ${tile(ps.calls ? `${ps.right} / ${ps.right + ps.wrong}` : '0', ps.calls ? `CALLS RIGHT · ${ps.waiting} WAITING` : 'CALLS MADE')}
        ${tile(st.since ? niceDate(st.since) : 'TODAY', 'EXPLORING SINCE')}
      </div>
      <div class="dash" aria-label="Your pace">
        ${tile(`${xs.activeDays} / ${xs.span}`, 'ACTIVE DAYS / DAYS SINCE THE FIRST')}
        ${tile(xs.perActiveDay.toFixed(1), 'FINDS PER ACTIVE DAY')}
        ${tile(String(xs.last30), 'FINDS IN THE LAST 30 DAYS')}
        ${tile(xs.starsPerDay.toFixed(1), 'STARS SEEN PER DAY')}
        ${tile(xs.favourite || 'NONE YET', 'FAVOURITE GROUP')}
      </div>
      <h3 class="profile-h">COLLECTION</h3>
      <ul class="profile-groups">${achievementGroups().map(g => `<li>
          <span class="profile-group">${esc(g.name)}</span>
          <span class="profile-track" aria-hidden="true"><span class="profile-bar" data-share="${g.earned / (g.open + g.hidden)}"></span></span>
          <span class="profile-count">${g.earned} / ${g.open}${g.hidden ? ' + ?' : ''}</span></li>`).join('')}</ul>
      <h3 class="profile-h">BADGES AND SHOWCASE</h3>
      <p class="profile-shelf">${badges.length || showcase.length
        ? badges.map(g => `<canvas width="16" height="16" data-badge="${esc(g)}" title="${esc(BADGES[g].name)}"></canvas>`).join('')
          + showcase.map(id => `<canvas width="16" height="16" data-trophy="${esc(id)}" title="${esc(ACH.get(id)?.title || '')}"></canvas>`).join('')
        : '<span class="status">A badge comes with every achievement of a group; pick showcase trophies in the collection.</span>'}</p>
      <h3 class="profile-h">EXPLORER CARD</h3>
      <div class="profile-card"></div>
      <p class="profile-links">
        <button type="button" class="ghost" id="profile-card-dl">DOWNLOAD MY EXPLORER CARD</button>
        <button type="button" class="ghost" data-go="ach">VIEW COLLECTION</button>
        <button type="button" class="ghost" data-go="log">CAPTAIN'S LOG</button>
        <button type="button" class="ghost" data-go="pred">PREDICTIONS</button></p>
  `;
    pane.querySelector('.profile-head .profile-bar').style.width = `${pct}%`;
    pane.querySelectorAll('.profile-groups .profile-bar').forEach(b => { b.style.width = `${Math.round(100 * Number(b.dataset.share))}%`; });
    pane.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
      const tab = document.getElementById(`tab-${b.dataset.go}`);
      tab.hidden = false;
      tab.focus();
      showTab(b.dataset.go);
    }));
    const card = explorerCard();   // 49d-connect.js
    card.setAttribute('role', 'img');
    card.setAttribute('aria-label', 'Your explorer card, as it downloads');
    pane.querySelector('.profile-card').append(card);
    pane.querySelector('#profile-card-dl').addEventListener('click', shareCard);
    const motto = pane.querySelector('#profile-motto'), mottoNote = pane.querySelector('#profile-motto-note');
    motto.addEventListener('change', () => {
      const v = motto.value.trim().replace(/\s+/g, ' ');
      if (!MOTTO.test(v)) { mottoNote.textContent = 'Not saved: the card can draw only letters, digits, spaces and . , - / ? % :'; return; }
      progress.motto = v;
      saveProgress();
      mottoNote.textContent = v ? 'Saved. It is on your explorer card.' : 'Motto cleared.';
      const old = pane.querySelector('.profile-card canvas'), card = explorerCard();
      card.setAttribute('role', 'img');
      card.setAttribute('aria-label', 'Your explorer card, as it downloads');
      old.replaceWith(card);
    });
    paintRankArt(pane);
  }

  // The ☆ beside each planet in a system's table (30-info.js): one favourite world; clicking it again clears it.
  document.getElementById('info').addEventListener('click', e => {
    const b = e.target.closest('button.fav[data-fav]');
    if (!b || !FAVORITE.test(b.dataset.fav)) return;
    progress.favoriteWorld = progress.favoriteWorld === b.dataset.fav ? '' : b.dataset.fav;
    saveProgress();
    document.querySelectorAll('#info button.fav').forEach(x => {
      const on = x.dataset.fav === progress.favoriteWorld;
      x.textContent = on ? '★' : '☆';
      x.setAttribute('aria-pressed', String(on));
    });
  });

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

  // ---------------------------------------------------------------- the campsite (the landing's first screen)
  // docs/plans/LANDING_CAMPSITE.md, LC-002: the observer's camp at night, the scene the user approved as concept art
  // (pixel-art/concepts/draft_campsite.png, drawn by scripts/starmap/draft_campsite.py: the same drawing in Python).
  // Drawn once into a 320 x 180 canvas, in the page background's palette (55-backdrop.js), and scaled up crisp by CSS.
  // LC-003: drawLandingCamp() redraws it from the one animation loop (60-loop.js) while the landing is open: the fire
  // flickers, its light moves on the ground and the trees, sparks rise, the stars twinkle. It follows the Animation
  // menu, stops with the loop when the page is idle or hidden, and stays a still picture with reduced motion.
  // Left to right: two pines, the tent, the fire, the explorer in a lawn chair writing by a red head torch, the
  // telescope pointing at Deneb (the bright blue star by the Kepler field), the van with its door open and lit.
  const CAMP_W = 320, CAMP_H = 180, CAMP_HORIZON = 128, CAMP_FIRE = [118, 162], CAMP_DOOR = [229, 150], CAMP_DENEB = [268, 46];
  const CAMP_WARM = '#ff9a3c', CAMP_LAMP = '#ffd98a';
  const CAMP_LOOP = 2.64, CAMP_MS = 110;   // one loop of the approved concept GIF (24 frames of 110 ms)
  let lastCamp = 0;
  const CAMP_TILT_MS = 1800, CAMP_FADE_MS = 600;   // LC-004: the tilt up, then the fade into the map
  let campTilt = null, campSkyAbove = null, campFrame = null;
  const CAMP_STARS = ['#ffffff', '#fff1b0', '#9fd8ff', '#ffd34d', '#ff9a3c', '#7ff0e0'];
  const CAMP_GROUND = ['#123440', '#10303a', '#0e2a32', '#0c242a', '#0b1f24', '#0a1a1e'];
  const CAMP_EXPLORER = [
    '......rrrr......',
    '.....rrrrrr.....',
    '.....rrrrrrL....',
    '.....hhssss.....',
    '.....hssssss....',
    '.....hsssss.....',
    '......ssss......',
    '....cjjjjjj.....',
    '...cjjjjjjjj....',
    '...cjjjjjjjss...',
    '...cjjjjjJJnnn..',
    '...cjjjjjJJnnn..',
    '...cjjjjjjJ.....',
    '...cccppppppp...',
    '...ccccpppppppp.',
    '...cccc.....pp..',
    '...a...a....pp..',
    '...a...a....pp..',
    '..a.....a...bbb.',
    '..a.....a...bbbb',
  ];
  const CAMP_INK = { r: '#c0453a', L: '#ff3a3a', h: '#3a2a20', s: '#e8b088', j: '#3d6fa0', J: '#2a4f78',
    n: '#f0e8d0', c: '#2f7a4f', a: '#9aa4ae', p: '#3a3a4a', b: '#2a2018' };
  const campNoise = (x, seed) => { const v = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };
  const campRGBs = {};
  const campRGB = c => (typeof c === 'string'
    ? (campRGBs[c] ||= [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))) : c);
  const campMix = (a, b, k) => { a = campRGB(a); b = campRGB(b); return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)); };

  // The scene in layers, built once: the sky, the land (trees and ground, with the van's steady door light already on
  // it), and the things in the camp. Each frame copies them and adds only what moves: the stars, the firelight on the
  // pixels it can reach (precomputed for the fire's three positions), the flames and the sparks.
  let campLayers = null;

  function campBuild() {
    const W = CAMP_W, H = CAMP_H, HZ = CAMP_HORIZON, TAU = Math.PI * 2;
    let px = null;
    const lit = new Map();   // pixel -> how strongly the fire reaches it (the ground 1, trees less)
    const put = (x, y, c) => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const [r, g, b] = campRGB(c), i = (y * W + x) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    };
    const get = (x, y) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const mark = (x, y, k = 1) => {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && y >= 0 && x < W && y < H) lit.set(y * W + x, k);
    };
    const rect = (xa, xb, ya, yb, c) => { for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) put(x, y, c); };
    const disc = (cx, cy, r, colour) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r) put(x, y, colour(d / r));
      }
    };
    const pine = (cx, base, height, width, colour, k) => {   // stacked tiers, each wider at its foot, ragged
      const tiers = Math.max(3, Math.floor(height / 9));
      for (let r = 0; r < height; r++) {
        const y = base - height + r, tier = r * tiers / height, f = tier - Math.floor(tier);
        const hw = (0.35 + 0.65 * f) * (r / height) * width / 2 + 0.6 + campNoise(r * 3 + cx, 5) * 1.4 - 0.7;
        for (let x = Math.trunc(cx - hw); x <= Math.trunc(cx + hw); x++) { put(x, y, colour); mark(x, y, k); }
      }
      for (let y = base - 3; y <= base; y++) { put(cx, y, '#1a1410'); mark(cx, y, k); }
    };
    const layer = () => (px = new Uint8ClampedArray(W * H * 4));

    // the sky: the page background's dithered bands and a faint Milky Way (the stars are drawn per frame)
    const sky = layer();
    for (let y = 0; y < H; y++) {
      const pos = Math.min(1, y / HZ) * (SKY_BANDS.length - 1), lo = Math.floor(pos);
      for (let x = 0; x < W; x++) put(x, y, SKY_BANDS[Math.min(SKY_BANDS.length - 1, lo + ((pos - lo) * 16 > BAYER[y & 3][x & 3] ? 1 : 0))]);
    }
    for (let y = 0; y < HZ; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs((x - 30) * 0.33 - (y + 10)) / 1.05;
      if (d < 16 && campNoise(x * 31 + y * 7, 3) > 0.35 + d / 24) put(x, y, campMix(get(x, y), '#5a6aa8', 0.35 * (1 - d / 16)));
    }

    // the land: two rows of small pines on the far side of the clearing, the clearing, the tall pines
    const land = layer();
    [[HZ + 4, '#0f2a3f', 5, 14], [HZ + 7, '#0c2236', 6, 11]].forEach(([base, col, gap, tall], row) => {
      for (let j = -1; j <= Math.floor(W / gap) + 1; j++) {
        pine(j * gap + Math.round(campNoise(j, 30 + row) * 3), base, 6 + Math.round(campNoise(j, 40 + row) * tall),
          7 + Math.round(campNoise(j, 50 + row) * 4), col, 0.35);
      }
      for (let y = base - 2; y < HZ + 7; y++) for (let x = 0; x < W; x++) { put(x, y, col); mark(x, y, 0.35); }
    });
    for (let y = HZ + 7; y < H; y++) {
      const pos = (y - HZ - 7) / (H - HZ - 7) * (CAMP_GROUND.length - 1), lo = Math.floor(pos);
      for (let x = 0; x < W; x++) {
        put(x, y, CAMP_GROUND[Math.min(CAMP_GROUND.length - 1, lo + ((pos - lo) * 16 > BAYER[y & 3][x & 3] ? 1 : 0))]);
        mark(x, y);
      }
    }
    for (let k = 0; k < 140; k++) {   // grass tufts
      const x = Math.floor(campNoise(k, 11) * W), y = HZ + 9 + Math.floor(campNoise(k, 12) * (H - HZ - 10));
      put(x, y, '#1a4448'); put(x + 1, y - 1, '#1a4448');
    }
    for (const [cx, base, hgt, wid, col, k] of [[78, 140, 40, 18, '#0c2236', 0.5], [262, 138, 46, 20, '#0c2236', 0.4],
      [14, 178, 150, 46, '#081626', 0.8], [36, 172, 112, 34, '#081626', 0.8], [306, 178, 140, 40, '#081626', 0.6]]) {
      pine(cx, base, hgt, wid, col, k);
    }
    // the van's door light is steady, so it goes on the land now; the fire's reach, for each of its three positions
    const glowAt = [], glowK = [[], [], []], steps = [0.1, 0.19, 0.28, 0.36, 0.42];
    for (const [key, k] of lit) {
      const x = key % W, y = Math.floor(key / W);
      const dd = Math.hypot(x - CAMP_DOOR[0], (y - CAMP_DOOR[1]) * 2.6);
      const lamp = y >= CAMP_DOOR[1] - 2 ? Math.max(0, 1 - dd / 34) ** 1.4 * 0.8 : 0;
      const level = Math.floor(lamp * 4 + BAYER[y & 3][x & 3] / 16);
      if (level) put(x, y, campMix(get(x, y), CAMP_LAMP, steps[Math.min(level, 4) - 1]));
      const g = [-1, 0, 1].map(s => Math.max(0, 1 - Math.hypot(x - CAMP_FIRE[0] - s, (y - CAMP_FIRE[1]) * (k === 1 ? 2.2 : 0.9)) / 95) ** 1.6 * k);
      if (g.some(v => v > 0)) { glowAt.push(key); g.forEach((v, s) => glowK[s].push(v)); }
    }

    // the camp: the tent, its right side lit by the fire
    const camp = layer();
    for (let r = 0; r < 22; r++) {
      const hw = r * 0.85;
      for (let x = Math.trunc(60 - hw); x <= Math.trunc(60 + hw); x++) {
        let c = x > 60 ? (r > 10 ? '#7a6a3a' : '#5a6a44') : '#2a4a40';
        if (r > 11 && Math.abs(x - 60) <= Math.max(0, r - 12) * 0.5) c = '#14201c';   // the open door
        put(x, 129 + r, c);
      }
    }
    for (let k = 0; k < 9; k++) { put(40 - k * 0.6, 159 - k * 1.3, '#4a5a5a'); put(80 + k * 0.6, 159 - k * 1.3, '#6a6a5a'); }

    // the van: cab to the right, the side door open and lit
    const x0 = 212, x1 = 292;
    for (let y = 124; y < 150; y++) for (let x = x0; x < x1; x++) {
      if ((y < 126 && (x < x0 + 2 || x > x1 - 3)) || (y < 137 && x > x1 - 1 - (137 - y) * 0.55)) continue;
      put(x, y, y < 137 ? '#8d8778' : '#5f727a');
    }
    rect(x0, x1 - 6, 137, 139, '#b5642f');
    rect(x0 + 4, x1 - 10, 121, 123, '#3a3a38');
    rect(x0 + 30, x0 + 44, 118, 121, '#5a4a3a');
    for (const [wa, wb] of [[238, 254], [258, 272]]) { rect(wa, wb, 128, 135, CAMP_LAMP); rect(wa, wb, 134, 135, '#d9a24a'); }
    for (let y = 128; y < 136; y++) for (let x = 276; x < Math.round(x1 - 2 - (137 - y) * 0.55); x++) put(x, y, '#2a3a48');
    rect(220, 235, 127, 149, '#e8b25a');
    rect(220, 235, 141, 143, '#a06a2a');
    rect(222, 228, 133, 141, '#c98a3a');
    put(232, 129, '#fff3b0'); put(232, 130, '#fff3b0');
    for (const wx of [226, 280]) disc(wx, 150, 4.6, q => (q < 0.35 ? '#777b80' : '#121416'));

    // the telescope on its tripod, pointing at Deneb
    const mx = 194, my = 145, [bx, by] = CAMP_DENEB;
    for (const [lx, ly] of [[178, 162], [194, 162], [187, 164]]) {
      for (let s = 0; s < 20; s++) put(mx + (lx - mx) * s / 19, my + (ly - my) * s / 19, lx < mx ? '#9aa4ae' : '#5a646e');
    }
    const ang = Math.atan2(by - my, bx - mx), ux = Math.cos(ang), uy = Math.sin(ang);
    for (let s10 = -90; s10 < 200; s10++) for (let w10 = -18; w10 <= 18; w10++) {
      const s = s10 / 10, w = w10 / 10;
      let c = null;
      if (s > 15) c = Math.abs(w) <= 2.2 ? '#2a2f38' : null;   // the dew shield
      else if (Math.abs(w) <= 1.6) c = w < -0.8 ? '#ffe2b0' : w < 0.6 ? '#e6eaef' : '#8a96a2';
      if (c) put(mx + ux * s - uy * w, my + uy * s + ux * w, c);
    }
    for (let s = 2; s < 8; s++) put(mx + ux * s - uy * 3.2, my + uy * s + ux * 3.2, '#c0c8d0');   // the finder
    put(mx - ux * 8.5, my - uy * 8.5, '#1a1a1a'); put(mx - ux * 9.5, my - uy * 9.5, '#1a1a1a');   // the eyepiece

    CAMP_EXPLORER.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') put(158 + c, 144 + r, CAMP_INK[ch]); }));

    const [fx0, fy0] = CAMP_FIRE;   // the ring of stones and the crossed logs
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU, sx = fx0 + Math.cos(a) * 9, sy = fy0 + 1 + Math.sin(a) * 2.6;
      put(sx, sy, Math.cos(a) < 0.3 ? '#9a7a5a' : '#5a5a5a'); put(sx + 1, sy, '#6a5a4a');
    }
    for (let k = 0; k < 11; k++) { put(fx0 - 5 + k, fy0 - 1 + Math.abs(k - 5) * 0.2, '#5a3a22'); put(fx0 - 5 + k, fy0 - 2 + (5 - k) * 0.3, '#3a2414'); }
    return { sky, land, camp, glowAt: Int32Array.from(glowAt), glowK: glowK.map(g => Float32Array.from(g)), steps };
  }

  function drawCampsite(canvas, t = 0) {
    const W = CAMP_W, H = CAMP_H, TAU = Math.PI * 2, L = (campLayers ||= campBuild());
    const img = new ImageData(W, H), px = img.data;
    const put = (x, y, c) => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const [r, g, b] = campRGB(c), i = (y * W + x) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    };
    const over = src => {
      for (let i = 3; i < src.length; i += 4) if (src[i]) { px[i - 3] = src[i - 3]; px[i - 2] = src[i - 2]; px[i - 1] = src[i - 1]; px[i] = 255; }
    };
    px.set(L.sky);
    for (let k = 0; k < 260; k++) {   // stars, twinkling
      if (Math.sin(t * TAU * (1 + k % 3) + k) < -0.6) continue;
      const x = Math.floor(campNoise(k, 1) * W), y = Math.floor(campNoise(k, 2) ** 1.6 * CAMP_HORIZON), c = CAMP_STARS[k % CAMP_STARS.length];
      put(x, y, c);
      if (k % 17 === 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, c);
    }
    const [bx, by] = CAMP_DENEB;   // Deneb, pulsing
    for (let y = by - 3; y <= by + 3; y++) for (let x = bx - 3; x <= bx + 3; x++) {
      const q = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / 2.2;
      if (q <= 1) put(x, y, q < 0.5 ? '#e8f4ff' : '#4a8fd6');
    }
    const pulse = 1 + Math.round((Math.sin(t * TAU) + 1) / 2);
    for (const s of [3 + pulse, -3 - pulse]) { put(bx + s, by, '#9fd8ff'); put(bx, by + s, '#9fd8ff'); }
    over(L.land);
    // the firelight: it flickers, and its centre wanders a little, so the light moves on the ground and the trees
    const flick = 0.82 + 0.12 * Math.sin(t * TAU * 3) + 0.08 * campNoise(Math.floor(t * 24), 6);
    const g = L.glowK[1 + Math.round(Math.sin(t * TAU * 2))], [wr, wg, wb] = campRGB(CAMP_WARM);
    for (let n = 0; n < L.glowAt.length; n++) {
      const key = L.glowAt[n], x = key % W, y = (key - x) / W;
      const level = Math.floor(g[n] * flick * 4 + BAYER[y & 3][x & 3] / 16);
      if (!level) continue;
      const k = L.steps[Math.min(level, 4) - 1], i = key * 4;
      px[i] += Math.round((wr - px[i]) * k); px[i + 1] += Math.round((wg - px[i + 1]) * k); px[i + 2] += Math.round((wb - px[i + 2]) * k);
    }
    over(L.camp);
    const [fx0, fy0] = CAMP_FIRE, step = Math.floor(t * 24);   // the flames and the sparks
    for (let dx = -5; dx <= 5; dx++) {
      const hh = (10 - 1.5 * Math.abs(dx)) * (0.7 + 0.4 * campNoise(dx * 13 + step, 4));
      for (let y = 0; y < Math.trunc(hh); y++) {
        const q = y / Math.max(hh, 1) + Math.abs(dx) * 0.06;
        put(fx0 + dx, fy0 - 3 - y, q < 0.3 && Math.abs(dx) <= 1 ? '#fff3b0' : q < 0.55 ? '#ffd34d' : q < 0.8 ? CAMP_WARM : '#e0452a');
      }
      if (campNoise(dx * 7 + step, 9) > 0.8) put(fx0 + dx, fy0 - 5 - hh, '#e0452a');   // a loose tongue of flame
    }
    for (let k = 0; k < 5; k++) {
      const p = (t * 2 + k * 0.23) % 1;
      if (p < 0.8) put(fx0 + Math.sin(p * 6 + k) * 3 + (k - 2) * 2, fy0 - 14 - p * 40, p < 0.4 ? '#ffd34d' : CAMP_WARM);
    }
    canvas.getContext('2d').putImageData(img, 0, 0);
  }

  function drawLandingCamp(now, force = false) {   // from the animation loop
    const canvas = document.querySelector('#landing .landing-scene');
    if (!canvas) return;
    if (campTilt) { drawCampTilt(canvas, now); return; }
    const still = REDUCED_MOTION || SYSTEM_MS === Infinity;
    if (!force && (still || now - lastCamp < CAMP_MS)) return;
    lastCamp = now;
    drawCampsite(canvas, still ? 0 : (now / 1000 / CAMP_LOOP) % 1);
  }

  // LC-004, START EXPLORING: the words fade, the camera tilts slowly up from the camp into the sky above it, and the
  // landing fades out onto the game's own starfield and map. Played by the one animation loop at its full rate; with
  // reduced motion or the animation off it is a plain cut. The progress is this browser's own, so a returning
  // explorer lands back in it.
  function startCampTilt(done) {
    const box = document.getElementById('landing');
    if (campTilt) return;
    if (!box || REDUCED_MOTION || SYSTEM_MS === Infinity) { done(); return; }
    box.scrollTop = 0;
    box.classList.add('landing-tilting');
    campTilt = { start: performance.now(), done, leaving: false };
    wake();
  }

  function campBuildSkyAbove() {   // the sky above the camp: the darkest band, the Milky Way going on, more stars
    const W = CAMP_W, H = CAMP_H, c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const img = new ImageData(W, H), px = img.data, base = campRGB(SKY_BANDS[0]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const yy = y - H, d = Math.abs((x - 30) * 0.33 - (yy + 10)) / 1.05;
      const col = d < 16 && campNoise(x * 31 + yy * 7, 3) > 0.35 + d / 24 ? campMix(base, '#5a6aa8', 0.35 * (1 - d / 16)) : base;
      const i = (y * W + x) * 4;
      px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
    }
    for (let k = 0; k < 220; k++) {
      const x = Math.floor(campNoise(k, 61) * W), y = Math.floor(campNoise(k, 62) * H), [r, g, b] = campRGB(CAMP_STARS[k % CAMP_STARS.length]);
      const i = (y * W + x) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b;
    }
    c.getContext('2d').putImageData(img, 0, 0);
    return c;
  }

  function drawCampTilt(canvas, now) {
    const p = Math.min(1, (now - campTilt.start) / CAMP_TILT_MS), o = Math.round(CAMP_H * (1 - Math.cos(Math.PI * p)) / 2);
    campFrame ||= Object.assign(document.createElement('canvas'), { width: CAMP_W, height: CAMP_H });
    campSkyAbove ||= campBuildSkyAbove();
    drawCampsite(campFrame, (now / 1000 / CAMP_LOOP) % 1);   // the camp keeps living as it slides away
    const ctx = canvas.getContext('2d');
    ctx.drawImage(campSkyAbove, 0, o - CAMP_H);
    ctx.drawImage(campFrame, 0, o);
    if (p < 1 || campTilt.leaving) return;
    campTilt.leaving = true;
    document.getElementById('landing')?.classList.add('landing-leaving');
    const done = campTilt.done;
    setTimeout(() => { if (campTilt) done(); }, CAMP_FADE_MS);
  }

  // ---------------------------------------------------------------- Tours and expeditions (the TOURS tab)
  // OD-007/008 (docs/plans/OBSERVATORY_DEPTH.md). Guided tours are fixed routes from star to star; the daily
  // expedition is a short route that is the same for everyone on a given day (UTC). The routes come from
  // data/tours.js (scripts/knowledge/export_tours.py), where each tour is a stated rule over the map's own data, so
  // every stop's reason is the data's own words. A stop counts when its system is opened, from the tour or any other
  // way. Only milestones earn achievements (the owner's decision of 5 December 2026).
  const TOUR_ACH = { changed: 'historic-tour', cousins: 'cousins-tour' };   // tour -> its own milestone
  const EXPEDITION_GOAL = 10;
  let toursData = null, toursLoad = null;
  function loadTours() {
    if (toursData) return Promise.resolve(toursData);
    if (!toursLoad) {
      toursLoad = loadScript('data/tours.js').then(() => (toursData = window.STARMAP_TOURS || null),
                                                      () => { toursLoad = null; return null; });
    }
    return toursLoad;
  }

  // The day's route: a fixed number of worlds from each class, picked by a hash of the date (no randomness that
  // differs between explorers), one world per system.
  function hashText(text) {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
  }
  function expeditionFor(date) {
    if (!toursData) return [];
    const out = [], systems = new Set();
    for (const [cls, n] of toursData.expedition.plan) {
      const pool = toursData.expedition.pools[cls] || [];
      let h = hashText(`${date}|${cls}`);
      for (let tries = 0, got = 0; got < n && tries < pool.length * 2; tries++) {
        const [system, world] = pool[h % pool.length];
        h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
        if (systems.has(system)) continue;
        systems.add(system);
        out.push({ system, world, cls });
        got++;
      }
    }
    return out;
  }

  // Saved state: progress.tours = { tour id: { s: start date, d: done date or '', v: [systems visited] } },
  // progress.expedition = { date, v: [systems] } (today's only), progress.expeditions = [dates completed].
  function tourState(id) { return progress.tours[id]; }
  function startTour(id, quiet = false) {
    if (progress.tours[id]) return;
    if (Object.keys(progress.tours).length >= JOURNEY_LIMITS.tours) {
      if (quiet) return;   // only reachable with more tours than the map has
      toast('ach tier-common', 'TOUR LOG FULL', `The log keeps ${JOURNEY_LIMITS.tours} tours; this one cannot be added.`, null, null);
      return;
    }
    const tour = toursData.tours.find(t => t.id === id);
    // stops opened before the tour began still count (the recent-systems list the game already keeps)
    progress.tours[id] = { s: today(), d: '', v: tour.stops.map(s => s[0]).filter(n => progress.systems.includes(n)).slice(0, JOURNEY_LIMITS.tourStops) };
    checkTour(tour);
    saveProgress();
  }
  function checkTour(tour) {
    const st = progress.tours[tour.id];
    if (!st || st.d || !tour.stops.every(s => st.v.includes(s[0]))) return;
    st.d = today();
    toast('ach tier-common', 'TOUR COMPLETE', `${tour.name}: every stop visited.`, null, null);
    achieve('first-tour');
    if (TOUR_ACH[tour.id]) achieve(TOUR_ACH[tour.id]);
  }

  // Called by systemOpened() (48-gallery.js) with each system's name.
  function tourVisit(name) {
    const active = Object.values(progress.tours).some(t => !t.d);
    const expToday = !progress.expeditions.includes(today());
    if (!active && !expToday) return;
    loadTours().then(data => {
      if (!data) return;
      let changed = false;
      for (const tour of data.tours) {
        const st = progress.tours[tour.id];
        if (!st || st.d || st.v.includes(name) || !tour.stops.some(s => s[0] === name) || st.v.length >= JOURNEY_LIMITS.tourStops) continue;
        st.v.push(name);
        changed = true;
        checkTour(tour);
      }
      const route = expeditionFor(today());
      if (route.some(r => r.system === name) && !progress.expeditions.includes(today())) {
        if (progress.expedition.date !== today()) { progress.expedition = { date: today(), v: [] }; changed = true; }
        if (!progress.expedition.v.includes(name) && progress.expedition.v.length < JOURNEY_LIMITS.expeditionStops) {
          progress.expedition.v.push(name);
          changed = true;
        }
        if (route.every(r => progress.expedition.v.includes(r.system))) {
          progress.expeditions = [...progress.expeditions, today()].slice(-JOURNEY_LIMITS.days);
          toast('ach tier-common', 'EXPEDITION COMPLETE', `Today's route is done: ${plural(progress.expeditions.length, 'expedition')} so far.`, null, null);
          if (progress.expeditions.length >= EXPEDITION_GOAL) achieve('ten-expeditions');
        }
      }
      if (changed) { saveProgress(); if (!panes.tours.hidden) renderTours(); }
    });
  }

  function openStop(system) {
    galleryDialog.close();
    input.value = system;
    lookup(system);
    sys.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  }

  const stopItem = (system, world, reason, done) => `<li class="tour-stop${done ? ' done' : ''}">
      <button type="button" class="linkish" data-stop="${esc(system)}">${done ? '✓ ' : ''}${esc(world)}</button>
      <span class="note">${esc(system === world ? reason : `${system}: ${reason}`)}</span></li>`;

  let openTour = '';
  function renderTours() {
    const pane = panes.tours;
    if (!toursData) {
      pane.innerHTML = '<p class="status">Loading the routes...</p>';
      loadTours().then(d => { if (d) renderTours(); else pane.innerHTML = '<p class="status">The routes could not load (offline?).</p>'; });
      return;
    }
    const date = today(), route = expeditionFor(date);
    const doneToday = progress.expeditions.includes(date);
    const visited = progress.expedition.date === date ? progress.expedition.v : [];
    const finished = toursData.tours.filter(t => tourState(t.id)?.d).length;
    pane.innerHTML = `
      <p class="gallery-progress"><b>${finished} / ${toursData.tours.length}</b> TOURS COMPLETE ·
        <b>${progress.expeditions.length}</b> EXPEDITIONS</p>
      <section class="tour-card expedition">
        <h3 class="facts-title">TODAY'S EXPEDITION${doneToday ? ' · COMPLETE' : ''}</h3>
        <p class="note">The same route for every explorer today: ${esc(toursData.expedition.plan.map(([c, n]) => `${n} ${c}`).join(', '))}.
          Open each world's system to visit it. A new route at midnight (UTC).</p>
        <ol class="tour-stops">${route.map(r => stopItem(r.system, r.world, r.cls, doneToday || visited.includes(r.system))).join('')}</ol>
      </section>
      <h3 class="facts-title">GUIDED TOURS</h3>
      <p class="note">Fixed routes through the map. Each one is chosen by the rule it states, from NASA's data and the
        observatory's notes; a stop counts once you open its system.</p>
      <ul class="tour-list">${toursData.tours.map(t => {
        const st = tourState(t.id), n = st ? t.stops.filter(s => st.v.includes(s[0])).length : 0;
        const status = st?.d ? 'COMPLETE' : st ? `${n} / ${t.stops.length}` : `${t.stops.length} STOPS`;
        const open = openTour === t.id;
        return `<li class="tour-card${st?.d ? ' done' : ''}">
          <button type="button" class="tour-head" data-tour="${esc(t.id)}" aria-expanded="${open}">
            <b>${esc(t.name.toUpperCase())}</b><span>${esc(status)}</span></button>
          ${open ? `<p class="note">${esc(t.rule)}</p>
            ${st ? '' : `<button type="button" class="ghost" data-start="${esc(t.id)}">START THIS TOUR</button>`}
            <ol class="tour-stops">${t.stops.map(([system, world, reason]) => stopItem(system, world, reason, !!st && st.v.includes(system))).join('')}</ol>` : ''}
        </li>`;
      }).join('')}</ul>`;
    pane.querySelectorAll('[data-tour]').forEach(b => b.addEventListener('click', () => {
      openTour = openTour === b.dataset.tour ? '' : b.dataset.tour;
      renderTours();
    }));
    pane.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', () => { startTour(b.dataset.start); renderTours(); }));
    pane.querySelectorAll('[data-stop]').forEach(b => b.addEventListener('click', () => {
      const t = toursData.tours.find(x => x.id === openTour);
      if (t && !tourState(t.id) && t.stops.some(s => s[0] === b.dataset.stop)) startTour(t.id, true);   // the first stop starts it (quietly: START says when the log is full)
      openStop(b.dataset.stop);
    }));
  }

  // ---------------------------------------------------------------- The Research Journal (the RESEARCH tab)
  // OD-009 (docs/plans/OBSERVATORY_DEPTH.md): the public scoreboard. Each model's dated predictions and its record on
  // NASA's rulings, the explorer's own record beside them, the debates where the two models disagree, and the
  // Researcher Journal's latest entries. data/journal.js (scripts/knowledge/export_journal.py) loads when the tab
  // opens. Every count is the true one, zero included: until NASA rules, the page says so.
  let journalData = null, journalLoad = null;
  function loadJournal() {
    if (journalData) return Promise.resolve(journalData);
    if (!journalLoad) {
      journalLoad = loadScript('data/journal.js').then(() => (journalData = window.STARMAP_JOURNAL || null),
                                                        () => { journalLoad = null; return null; });
    }
    return journalLoad;
  }

  const RESEARCHER = { 'star-gazer': 'STAR GAZER', colossus: 'COLOSSUS', archivist: 'THE ARCHIVIST' };
  const record = (right, wrong) => (right + wrong ? `${right} right · ${wrong} wrong` : 'none settled yet');

  function renderJournal() {
    const pane = panes.journal;
    if (!journalData) {
      pane.innerHTML = '<p class="status">Opening the journal...</p>';
      loadJournal().then(d => { if (d) renderJournal(); else pane.innerHTML = '<p class="status">The journal could not load (offline?).</p>'; });
      return;
    }
    const j = journalData, sg = j.models['star-gazer'], co = j.models.colossus, you = predictionStats();
    const since = j.since ? niceDate(j.since) : '';
    const card = (who, line1, line2, cls = '') => `<div class="dash-tile${cls}"><b>${esc(who)}</b>
      <span>${esc(line1)}</span><span>${esc(line2)}</span></div>`;
    const settled = j.debates.filter(d => d[6]).length;
    const debates = j.debates.map(([koi, system, sgCall, sgPct, coCall, coPct, ruling, winner, date]) => `<tr class="${ruling ? 'settled' : 'waiting'}">
        <td>${esc(koi)}</td>
        <td>${system ? `<button type="button" class="linkish" data-system="${esc(system)}">${esc(system)}</button>` : '-'}</td>
        <td>${esc(sgCall.toUpperCase())} (${esc(String(sgPct))}%)</td>
        <td>${esc(coCall.toUpperCase())} (${esc(String(coPct))}%)</td>
        <td>${ruling ? `${esc(ruling.toUpperCase())} · ${esc(niceDate(date))}${winner ? ` · ${esc(winner)} called it` : ''}` : 'waiting'}</td></tr>`).join('');
    const entries = j.entries.map(([date, who, title, summary]) => `<li class="log-entry">
        <span class="log-date">${esc(niceDate(date))}</span>
        <span class="log-kind">${esc(RESEARCHER[who] || who.toUpperCase())}</span>
        <b class="log-title">${esc(title)}</b><span class="log-text">${esc(summary)}</span></li>`).join('');
    pane.innerHTML = `
      <p class="gallery-progress"><b>RESEARCH JOURNAL</b></p>
      <p class="note">Every prediction here was published with its date before NASA ruled, and NASA's ruling settles
        it once. The counts are the true ones, zero included.
        <button type="button" class="linkish" data-star-gazer>How Star Gazer works</button></p>
      <div class="dash" aria-label="The scoreboard">
        ${card('STAR GAZER', `${fmt(sg.scored)} open candidates scored${since ? ` on ${since}` : ''}`, record(sg.right, sg.wrong))}
        ${card('COLOSSUS', `${fmt(co.scored)} giant candidates scored (experimental)`, record(co.right, co.wrong))}
        ${card('YOU', `${fmt(you.calls)} call${you.calls === 1 ? '' : 's'} made`, record(you.right, you.wrong), ' right')}
      </div>
      <p>${j.ruled ? `NASA has ruled on <b>${fmt(j.ruled)}</b> of these candidates since ${esc(since)}.`
        : `NASA has not ruled on any of these candidates since ${esc(since || 'the predictions were made')}. Kepler's
           candidates are settled slowly now, years after the mission: the first ruling will be the first real test of
           every prediction here, the models' and yours.`}</p>
      <h3 class="facts-title">THE DEBATES <span class="ach-count">${fmt(j.debates.length)} · ${fmt(settled)} settled · ${fmt(j.debates.length - settled)} waiting</span></h3>
      <p class="note">The candidates where Star Gazer and Colossus disagree. Neither model sees the other's answer, and
        NASA's ruling decides who was right.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Candidate</th><th>System</th><th>Star Gazer</th><th>Colossus</th><th>NASA</th></tr></thead>
        <tbody>${debates}</tbody></table></div>
      <h3 class="facts-title">THE JOURNAL <span class="ach-count">${fmt(j.entryCount)} entr${j.entryCount === 1 ? 'y' : 'ies'}</span></h3>
      ${entries ? `<ol class="log">${entries}</ol>` : `<p class="status">No entries yet. The journal records only real
        changes in NASA's data (a ruling, a reclassification) and each model's settled predictions, so it starts with
        NASA's first ruling.</p>`}`;
    pane.querySelectorAll('button[data-system]').forEach(b => b.addEventListener('click', () => {
      const star = byName.get(b.dataset.system.toLowerCase());
      if (star) { galleryDialog.close(); choose(star); }
    }));
  }

  // ---------------------------------------------------------------- the installable app (iPhone and Android)
  // The map installs from the browser as an app (a progressive web app): its own icon on the home screen, full screen,
  // and it keeps working offline (sw.js, manifest.webmanifest, icons from scripts/starmap/make_app_icons.py). One build
  // serves both phones: Android's Chrome can install it with one tap (the browser's own prompt, kept here until the
  // explorer asks); the iPhone's Safari installs it from its Share menu, so the page shows the steps. GET THE APP in
  // Settings and on the welcome screen lets the explorer choose IPHONE or ANDROID.

  let appInstallPrompt = null;   // Android/Chrome's install prompt, saved until the explorer chooses ANDROID
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); appInstallPrompt = e; });
  window.addEventListener('appinstalled', () => { appInstallPrompt = null; });

  // Offline support: only over https (or localhost), never under automated testing unless a test asks (?sw).
  if ('serviceWorker' in navigator && window.isSecureContext && (!navigator.webdriver || /[?&]sw\b/.test(location.search))) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const appInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  function appPlatformGuess() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
    return /Android/.test(ua) ? 'android' : null;
  }

  const APP_STEPS = {
    iphone: ['Open this page in Safari on your iPhone or iPad.',
      'Tap the Share button (the square with an arrow pointing up).',
      'Scroll down and tap Add to Home Screen, then Add.',
      'Open Star Map from your home screen: it runs full screen and works offline.'],
    android: ['Open this page in Chrome on your Android phone.',
      'Tap the menu (three dots) at the top right.',
      'Tap Install app (on some phones: Add to Home screen), then Install.',
      'Open Star Map from your home screen: it runs full screen and works offline.'],
  };

  // The choice, then that phone's way in. `panel` is the element to fill (Settings or the welcome screen).
  function showAppChoice(panel, pick = null) {
    panel.hidden = false;
    if (appInstalled()) {
      panel.innerHTML = '<p>You are using the app already. Your progress is kept on this device.</p>';
      return;
    }
    const guess = appPlatformGuess();
    const chosen = pick || null;
    const button = p => `<button type="button" class="ghost${p === guess ? ' app-guess' : ''}" data-app="${p}"
      ${chosen === p ? 'aria-pressed="true"' : ''}>${p === 'iphone' ? 'IPHONE' : 'ANDROID'}</button>`;
    const steps = chosen ? `<ol class="app-steps">${APP_STEPS[chosen].map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '';
    const oneTap = chosen === 'android' && appInstallPrompt
      ? '<button type="button" data-app="install">INSTALL NOW</button>' : '';
    panel.innerHTML = `<p>Which phone is it for?${guess ? ' (This looks like ' + (guess === 'iphone' ? 'an iPhone' : 'an Android phone') + '.)' : ''}</p>
      <div class="app-choice">${button('iphone')}${button('android')}</div>${oneTap}${steps}
      ${chosen ? `<p class="status">The same map as here, nothing extra to download from a store. Your progress stays on
        each device, so the app starts fresh: move it with DOWNLOAD MY EXPLORER ARCHIVE and LOAD AN EXPLORER ARCHIVE in
        Settings.</p>` : ''}`;
    panel.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });   // keep the keyboard's place
    panel.querySelectorAll('[data-app]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      if (b.dataset.app !== 'install') { showAppChoice(panel, b.dataset.app); return; }
      const prompt = appInstallPrompt;
      appInstallPrompt = null;   // the browser allows one prompt per event
      prompt.prompt();
      prompt.userChoice.finally(() => showAppChoice(panel, 'android'));
    }));
  }

  // GET THE APP (the camp and Settings) shows or hides its panel, and says which (aria-expanded).
  function appPanelToggle(button, panel) {
    if (panel.hidden) showAppChoice(panel); else panel.hidden = true;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  }

  document.getElementById('set-app').addEventListener('click', e =>
    appPanelToggle(e.currentTarget, document.getElementById('set-app-panel')));

  // ---------------------------------------------------------------- wiring
  const input = document.getElementById('query');
  const suggest = document.getElementById('suggest');
  document.getElementById('search').addEventListener('submit', e => {
    e.preventDefault();
    closeSuggestions();
    lookup(input.value);
    revealPick();
  });

  // NAV-002: on a narrow screen the system panel sits under the map, so whatever the player picks (a tap on the map,
  // a search, a chip, the dice, a suggestion) is brought into view; MAP ↑ goes back. A link opened on load is left
  // where it lands. The width is the one at which the panels stack (style.css, main).
  const NARROW = window.matchMedia('(max-width: 760px)');
  const sysPanel = document.getElementById('sys-title').closest('.panel');
  const mapPanel = document.getElementById('map').closest('.panel');
  function revealPick() {
    if (!NARROW.matches) return;
    const top = sysPanel.getBoundingClientRect().top;
    if (top >= 0 && top <= innerHeight * 0.4) return;   // already in view
    sysPanel.scrollIntoView({ block: 'start', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  }
  document.getElementById('sys-map').addEventListener('click', () => {
    mapPanel.scrollIntoView({ block: 'start', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    document.getElementById('map').focus({ preventScroll: true });
  });

  // NAV-009: skip links to the map and the system view, the first stops for a keyboard.
  document.querySelector('.skip-links').addEventListener('click', e => {
    const b = e.target.closest('[data-skip]');
    if (!b) return;
    const target = document.getElementById(b.dataset.skip);
    target.scrollIntoView({ block: 'center' });
    target.focus({ preventScroll: true });
  });

  // Type-ahead: system names and KOI numbers, spotlight and drawn systems first.
  const searchIndex = STARS.map(s => ({
    s,
    keys: [s[COL.name].toLowerCase(), ...(s[COL.koi] != null ? [`koi-${s[COL.koi]}`] : [])],
    rank: s[COL.spot] ? 0 : s[COL.drawn] ? 1 : 2,
  }));
  let options = [], active = -1;

  function closeSuggestions() {
    suggest.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    options = []; active = -1;
  }

  function showSuggestions() {
    let q = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (/^koi\s*\d/.test(q)) q = q.replace(/^koi\s*-?\s*/, 'koi-');
    if (/^kepler\s*\d/.test(q)) q = q.replace(/^kepler\s*-?\s*/, 'kepler-');
    if (q.length < 2) {   // empty box: the systems you viewed last
      const recent = q ? [] : [...progress.systems].reverse().map(n => byName.get(n.toLowerCase())).filter(Boolean).slice(0, 5);
      if (!recent.length) { closeSuggestions(); return; }
      renderSuggestions(recent, 'recently viewed');
      return;
    }
    const starts = [], contains = [];
    for (const item of searchIndex) {
      if (item.keys.some(k => k.startsWith(q))) starts.push(item);
      else if (item.keys.some(k => k.includes(q))) contains.push(item);
    }
    const byRank = (a, b) => a.rank - b.rank ||
      a.s[COL.name].localeCompare(b.s[COL.name], 'en', { numeric: true });
    const eggs = EGGS.filter(e => progress.eggs[e.id] && (e.name.toLowerCase().includes(q) || e.query.toLowerCase().includes(q)))
      .slice(0, 3).map(egg => ({ egg }));   // easter eggs you've found are easy to revisit
    renderSuggestions([...eggs, ...[...starts.sort(byRank), ...contains.sort(byRank)].map(item => item.s)].slice(0, 8));
  }

  function renderSuggestions(list, note) {
    options = list;
    if (!options.length) { closeSuggestions(); return; }
    active = -1;
    suggest.innerHTML = options.map((s, i) => (s.egg ? `
      <li role="option" id="opt-${i}" data-i="${i}">${esc(s.egg.name)}<span>★ easter egg you found</span></li>` : `
      <li role="option" id="opt-${i}" data-i="${i}">${esc(s[COL.name])}
        <span>${note ? esc(note) : `${s[COL.koi] != null && !s[COL.name].startsWith('KOI') ? `KOI-${fmt(s[COL.koi])} · `.replace(/,/g, '') : ''}${
          s[COL.drawn] ? plural(s[COL.np], 'planet') : plural(s[COL.np], 'candidate')}`}</span></li>`)).join('');
    suggest.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function setActive(i) {
    active = (i + options.length) % options.length;
    if (!options[active].egg) prefetch(options[active]);
    suggest.querySelectorAll('li').forEach((li, k) => li.setAttribute('aria-selected', String(k === active)));
    input.setAttribute('aria-activedescendant', `opt-${active}`);
  }

  function choose(s) {
    if (s.egg) { input.value = s.egg.query; closeSuggestions(); lookup(s.egg.query); return; }
    input.value = s[COL.name];
    closeSuggestions();
    select(s);
    revealPick();
  }

  input.addEventListener('input', () => {   // emojis typed or pasted into the search box disappear at once
    const clean = noEmoji(input.value);
    if (clean !== input.value) {
      const at = noEmoji(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
      input.value = clean;
      input.setSelectionRange(at, at);
    }
    showSuggestions();
  });
  input.addEventListener('focus', showSuggestions);
  input.addEventListener('keydown', e => {
    if (suggest.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') closeSuggestions();
  });
  input.addEventListener('blur', () => setTimeout(closeSuggestions, 150));
  suggest.addEventListener('mousedown', e => {   // mousedown fires before the input's blur
    const li = e.target.closest('li');
    if (li) { e.preventDefault(); choose(options[Number(li.dataset.i)]); }
  });

  // Surprise me: a random drawn system.
  const drawnStars = STARS.filter(s => s[COL.drawn]);
  document.getElementById('random').addEventListener('click', () => {
    achieve('dice');
    choose(drawnStars[Math.floor(Math.random() * drawnStars.length)]);
  });

  // Highlight toggles under the map.
  const highlightBox = document.getElementById('highlights');
  for (const [key, [name]] of Object.entries(HIGHLIGHTS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.key = key;
    b.setAttribute('aria-pressed', 'false');
    b.textContent = `${name} (${fmt(highlightSets[key].size)})`;
    b.addEventListener('click', () => {
      highlight = highlight === key ? null : key;
      if (highlight === 'hz') achieve('goldilocks');
      if (highlight) highlightTried(highlight);
      highlightBox.querySelectorAll('button').forEach(x =>
        x.setAttribute('aria-pressed', String(x.dataset.key === highlight)));
      renderBase();
    });
    highlightBox.appendChild(b);
  }
  const board = document.createElement('button');
  board.type = 'button'; board.className = 'chip';
  board.innerHTML = `${iconCanvas('trophy')} next planets`;   // pixel trophy (49c-ui.js)
  board.addEventListener('click', showLeaderboard);
  highlightBox.appendChild(board);

  // The spotlight chips are written into index.html by build_web.py, so the page does not jump when this runs (NAV-014).
  // If they ever differ from the data (a data refresh before a rebuild), they are made again here.
  const chips = document.getElementById('chips');
  if ([...chips.querySelectorAll('button[data-name]')].map(b => b.dataset.name).join('\n') !== SPOTLIGHT.join('\n')) {
    chips.replaceChildren(...SPOTLIGHT.map(name => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = name; b.dataset.name = name;
      return b;
    }));
  }
  chips.addEventListener('click', e => {
    const b = e.target.closest('button[data-name]');
    if (!b) return;
    input.value = b.dataset.name;
    lookup(b.dataset.name);
    revealPick();
  });

  document.getElementById('legend-sg').hidden = !DATA.scored;
  document.getElementById('exported').textContent = `Exported ${DATA.exported}.`;

  const START_INFO = info.innerHTML;   // the start screen, for Back to the first page of a visit
  function showStart() {
    ++selectToken;
    title.textContent = 'PICK A STAR';
    info.innerHTML = START_INFO;
    setScene(null);
    selected = null;
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', 'false'));
  }
  function fromHash() {
    if (location.hash === handledHash) return;
    handledHash = location.hash;
    clearTimeout(hashTimer);   // a zoom still waiting to be written belongs to the page we left
    if (!location.hash) { closeWorldProfile(); showStart(); return; }
    let q;
    try {
      q = decodeURIComponent(location.hash.slice(1)).slice(0, MAX_QUERY);
    } catch {
      return;   // malformed %-escape in a hand-edited link: ignore it
    }
    const [name, query = ''] = q.split('?');
    const params = new URLSearchParams(query);
    pendingView = { view: params.get('view'), zoom: params.get('zoom'), edge: params.get('edge'), planet: params.get('planet') };
    if (query) achieve('link');
    closeWorldProfile();   // Back from an open profile: the page it belonged to
    if (name) { input.value = name; lookup(name, false); }
  }
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('popstate', fromHash);
  renderBase();
  fromHash();

  // ---------------------------------------------------------------- page background: a pixel night sky
  // A fixed canvas behind the whole page (docs/plans/done/BACKGROUND.md; concept pixel-art/concepts/draft_background.gif):
  // a dithered navy-to-teal sky, twinkling stars, a bright blue star, the odd shooting star, three layers of
  // drifting clouds and a tree line. Drawn small (about 320 pixels wide) and scaled up, so it stays crisp and
  // cheap; the parts that never change are drawn once per window size. It moves with the main animation loop
  // (60-loop.js), so it follows the Animation menu, stops when the page is idle, and is still with reduced motion.
  // Settings: animated, still, or plain (the old flat colour); the moon button in the header pauses and resumes it.
  const backdrop = document.getElementById('backdrop');
  const bctx = backdrop.getContext('2d');
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const SKY_BANDS = ['#070b1a', '#0a1230', '#0d1d40', '#10294f', '#12385e', '#14506e', '#17707f', '#1fa0a8'];
  const STAR_INK = ['#ffffff', '#fff1b0', '#9fd8ff', '#ffd34d', '#ff9a3c', '#7ff0e0'];
  const CLOUD_LAYERS = [   // far to near: base height (fraction of the sky), body, lit rim, how many, drift speed (px/s)
    { y: 0.62, col: '#0e2340', rim: '#24507a', n: 4, speed: 0.6 },
    { y: 0.74, col: '#123a58', rim: '#2f8098', n: 5, speed: 1.1 },
    { y: 0.84, col: '#16566a', rim: '#46b8c0', n: 6, speed: 1.8 },
  ];
  const bnoise = (x, seed) => { const v = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };
  let BW = 320, BH = 180, skyLayer = null, treeLayer = null, cloudLayers = [], stars = [], lastBackdrop = 0;
  const backdropMode = () => (['animated', 'still', 'plain'].includes(progress.backdrop) ? progress.backdrop : 'animated');

  function layer(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw((x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }, ctx);
    return c;
  }

  function buildBackdrop() {   // everything that only changes with the window's shape
    BW = Math.round(Math.min(480, Math.max(200, innerWidth / 3)));   // about 3 screen pixels per sky pixel
    BH = Math.max(120, Math.min(420, Math.round(BW * innerHeight / Math.max(1, innerWidth))));
    backdrop.width = BW; backdrop.height = BH;
    const horizon = BH - Math.round(BH * 0.19);
    skyLayer = layer(BW, BH, put => {
      for (let y = 0; y < BH; y++) {
        const pos = Math.min(1, y / horizon) * (SKY_BANDS.length - 1), lo = Math.floor(pos), frac = pos - lo;
        for (let x = 0; x < BW; x++) put(x, y, SKY_BANDS[Math.min(SKY_BANDS.length - 1, lo + (frac * 16 > BAYER[y & 3][x & 3] ? 1 : 0))]);
      }
    });
    const count = Math.round((innerWidth < 600 ? 120 : 260) * BH / 180);
    stars = Array.from({ length: count }, (_, k) => ({
      x: Math.floor(bnoise(k, 1) * BW), y: Math.floor(bnoise(k, 2) ** 1.6 * horizon * 0.95),
      c: STAR_INK[k % STAR_INK.length], cross: k % 17 === 0, rate: 1 + (k % 3), phase: k,
    }));
    cloudLayers = CLOUD_LAYERS.slice(innerWidth < 600 ? 1 : 0).map((L, band) => {
      const base = Math.round(horizon * L.y + BH * 0.08), w = BW + 80;
      return { speed: L.speed, w, c: layer(w, BH, put => {
        for (let n = 0; n < L.n; n++) {
          const cx = bnoise(n, band + 3) * w, size = 7 + band * 2 + bnoise(n, band + 8) * 5;
          for (let j = 0; j < 5; j++) {   // a cloud: five round lumps on a flat base
            const lx = cx + (j - 2) * size * 0.8, ly = base - bnoise(n * 7 + j, band) * size * 0.6, r = size * (0.6 + bnoise(j, n + band) * 0.5);
            for (let y = Math.floor(ly - r); y < base + 4; y++) for (let x = Math.floor(lx - r); x <= lx + r; x++) {
              const d = Math.hypot(x - lx, y - ly);
              if (d > r && !(y >= ly && Math.abs(x - lx) <= r)) continue;
              const rim = d > r - 1.2 && y < ly && x - lx < r * 0.4;
              put(((x % w) + w) % w, y, rim ? L.rim : L.col);
            }
          }
        }
      }) };
    });
    treeLayer = layer(BW, BH, put => {
      for (let x = 0; x < BW; x++) {
        const back = horizon + 6 - 9 * bnoise(x >> 2, 7) - 4 * Math.sin(x / 17), front = horizon + 14 - 7 * bnoise(x >> 1, 9) - 5 * Math.sin(x / 11 + 2);
        for (let y = Math.floor(back); y < BH; y++) put(x, y, y < front ? '#0f2a3f' : '#081626');
      }
    });
    backdrop.hidden = backdropMode() === 'plain';
    drawBackdrop(performance.now(), true);
  }

  function drawBackdrop(now, force = false) {   // from the animation loop (~8 fps)
    if (backdrop.hidden || !skyLayer) return;
    const still = REDUCED_MOTION || backdropMode() === 'still';
    if (!force && (still || now - lastBackdrop < 110)) return;
    lastBackdrop = now;
    const t = still ? 0 : now / 1000;
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(skyLayer, 0, 0);
    for (const s of stars) {   // twinkling: each star dims now and then, at its own pace
      if (Math.sin(t * Math.PI * 2 * s.rate * 0.15 + s.phase) < -0.6) continue;
      bctx.fillStyle = s.c;
      bctx.fillRect(s.x, s.y, 1, 1);
      if (s.cross) { bctx.fillRect(s.x - 1, s.y, 3, 1); bctx.fillRect(s.x, s.y - 1, 1, 3); }
    }
    const bx = Math.round(BW * 0.2), by = Math.round(BH * 0.24), pulse = 1 + Math.round((Math.sin(t * 1.3) + 1) / 2);
    bctx.fillStyle = '#4a8fd6';   // the bright blue star (Deneb: the Kepler field is in Cygnus)
    bctx.fillRect(bx - 2, by - 1, 5, 3); bctx.fillRect(bx - 1, by - 2, 3, 5);
    bctx.fillStyle = '#e8f4ff';
    bctx.fillRect(bx - 1, by, 3, 1); bctx.fillRect(bx, by - 1, 1, 3);
    bctx.fillStyle = '#9fd8ff';
    for (const k of [3 + pulse, -3 - pulse]) { bctx.fillRect(bx + k, by, 1, 1); bctx.fillRect(bx, by + k, 1, 1); }
    if (!still) drawBackdropMeteor(t);
    for (const L of cloudLayers) {   // clouds drift right, nearer layers faster
      const off = Math.round((t * L.speed) % L.w);
      bctx.drawImage(L.c, off - L.w, 0);
      bctx.drawImage(L.c, off, 0);
    }
    bctx.drawImage(treeLayer, 0, 0);
  }

  // A meteor seen from the ground (docs/plans/done/SKY_EVENTS_DRAFTS.md, version B, after photos of the 2021 Perseids), now
  // and then rather than on a beat: a green-white head, a trail cooling from yellow to orange and red, a last flare, and
  // a faint green train that lingers a moment after it is gone. Each one picks its own place, angle and length.
  const METEOR_EVERY = 31, METEOR_BURN = 0.9, METEOR_TRAIN = 1.8;   // seconds
  function drawBackdropMeteor(t) {
    const n = Math.floor(t / METEOR_EVERY), c = t - n * METEOR_EVERY - bnoise(n, 5) * 12;   // when in its slot it falls
    if (c < 0 || c > METEOR_BURN + METEOR_TRAIN) return;
    const len = 18 + Math.round(bnoise(n, 1) * 16), slope = 0.3 + bnoise(n, 2) * 0.5, dir = bnoise(n, 3) < 0.5 ? 1 : -1;
    const x0 = BW * (0.15 + 0.7 * bnoise(n, 4)), y0 = BH * (0.05 + 0.18 * bnoise(n, 6));
    const f = Math.min(1, c / METEOR_BURN), at = s => [Math.round(x0 + dir * s), Math.round(y0 + s * slope)];
    const head = len * f, fade = Math.max(0, (c - METEOR_BURN) / METEOR_TRAIN);
    for (let s = 0; s < head - 4; s += 1) {   // the train along its whole path, fading from the start
      if (bnoise(s, n) < 0.35 + fade * 0.65) continue;
      const [x, y] = at(s);
      bctx.fillStyle = fade < 0.5 ? '#2f8a5a' : '#1f5a40';
      bctx.fillRect(x, y, 1, 1);
    }
    if (c > METEOR_BURN) return;
    const ink = ['#ffffff', '#d8ffe8', '#9dffc4', '#ffe27a', '#ffd34d', '#ff9a3c', '#e0602f', '#a83a22'];
    for (let k = 0; k < Math.min(ink.length, head); k++) {   // the hot head and its cooling trail
      const [x, y] = at(head - k);
      bctx.fillStyle = ink[k];
      bctx.fillRect(x, y, 1, 1);
    }
    if (f > 0.75) {   // the flare as it breaks up
      const [x, y] = at(head);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(x - 1, y, 3, 1); bctx.fillRect(x, y - 1, 1, 3);
    }
  }

  let backdropTimer = 0;
  addEventListener('resize', () => { clearTimeout(backdropTimer); backdropTimer = setTimeout(buildBackdrop, 200); });
  const backdropSetting = document.getElementById('set-backdrop');
  backdropSetting.value = backdropMode();
  function setBackdropMode(mode) {
    progress.backdrop = mode;
    saveProgress();
    backdropSetting.value = mode;
    buildBackdrop();
    syncSkyToggle();
  }
  backdropSetting.addEventListener('change', () => setBackdropMode(backdropSetting.value));
  // The header's moon button: one click pauses the night sky (still) or brings it back (animated, also from plain).
  const skyToggle = document.getElementById('sky-toggle');
  function syncSkyToggle() {
    const on = backdropMode() === 'animated';
    skyToggle.setAttribute('aria-pressed', String(on));
    skyToggle.title = on ? 'Background animation: on (click to pause the night sky)' : 'Background animation: off (click to animate the night sky)';
    skyToggle.querySelector('canvas').dataset.icon = on ? 'sky' : 'skyPaused';
    paintIcons(skyToggle);
  }
  skyToggle.addEventListener('click', () => setBackdropMode(backdropMode() === 'animated' ? 'still' : 'animated'));
  buildBackdrop();
  syncSkyToggle();

  // ---------------------------------------------------------------- the universe, in scales (docs/plans/UNIVERSE_SECTORS.md)
  // The UNIVERSE button swaps the map for a zoom-out ladder: Kepler's field (the map itself) -> the Sun's
  // neighbourhood -> the Milky Way -> the Local Group -> Laniakea -> the observable universe. ◀ ▶ (or the arrow
  // keys) step through it. Positions and distances are real where the text says so (sources in each sector's
  // note); the Milky Way, Laniakea and the cosmic web are labelled illustrations. Now and then a flare drifts
  // across: catch it, and it's an astronaut, lost in orbit (secret achievement).
  const uniCanvas = document.getElementById('universe-view');
  const uctx = uniCanvas.getContext('2d');
  const UW = uniCanvas.width, UH = uniCanvas.height, UCX = UW / 2, UCY = UH / 2;
  const LY_PC = 3.2616;   // light-years per parsec

  // The Sun's neighbourhood: every star with confirmed planets within 4 parsecs (NASA Exoplanet Archive,
  // pscomppars, queried 17 October 2026: name, RA, Dec in degrees, distance in parsecs, planets), plus the
  // best-known nearby stars without confirmed planets (SIMBAD positions, rounded).
  const NEAR_HOSTS = [
    ['PROXIMA', 217.393, -62.676, 1.301, 2], ['BARNARD', 269.449, 4.738, 1.827, 4], ['EPS ERIDANI', 53.228, -9.458, 3.203, 1],
    ['GJ 887', 346.503, -35.847, 3.287, 4], ['ROSS 128', 176.938, 0.799, 3.375, 1], ['GL 725 A', 280.683, 59.638, 3.521, 1],
    ['GJ 15 A', 4.613, 44.025, 3.562, 2], ['TAU CETI', 26.009, -15.934, 3.603, 3], ['EPS INDI', 330.871, -56.797, 3.639, 1],
    ['GJ 1061', 54.003, -44.514, 3.673, 3], ['YZ CETI', 18.133, -16.996, 3.712, 3], ['TEEGARDEN', 43.269, 16.865, 3.831, 3],
    ['KAPTEYN', 77.959, -45.043, 3.933, 1],
  ];
  const NEAR_STARS = [   // no confirmed planets: name, RA, Dec, distance (pc), colour
    ['ALPHA CEN', 219.90, -60.83, 1.339, '#fff1b0'], ['WOLF 359', 164.12, 7.01, 2.41, '#ff8a5c'],
    ['LALANDE 21185', 165.83, 35.97, 2.55, '#ff8a5c'], ['SIRIUS', 101.29, -16.72, 2.64, '#cfe3ff'], ['PROCYON', 114.83, 5.22, 3.51, '#fff7e0'],
  ];
  const KEPLER_FIELD = [290.67, 44.5];   // the field's centre (RA, Dec), in Cygnus and Lyra

  // Local Group galaxies (McConnachie 2012, AJ 144, 4): galactic longitude, latitude (degrees), distance in
  // millions of light-years. Seen from above the Milky Way's north pole.
  const LOCAL_GROUP = [
    ['ANDROMEDA', 121.17, -21.57, 2.55, 7], ['TRIANGULUM', 133.61, -31.33, 2.64, 4], ['NGC 6822', 25.34, -18.40, 1.50, 2],
    ['IC 1613', 129.73, -60.58, 2.46, 2], ['LEO I', 225.99, 49.11, 0.83, 1], ['LMC', 280.47, -32.89, 0.166, 2],
    ['SMC', 302.80, -44.30, 0.209, 1], ['', 5.57, -14.17, 0.085, 1], ['', 121.15, -21.98, 2.64, 1], ['', 120.72, -21.14, 2.69, 1],
  ];

  const SECTORS = [
    { name: "KEPLER'S FIELD", kind: 'EXPLORE', purpose: 'Explore the systems Kepler watched: click any star on the map.', size: 'the map: stars out to a few thousand light-years',
      facts: 'Every pixel is a star Kepler watched, in Cygnus and Lyra. Half of them are within about 2,800 light-years (NASA, Gaia). Step out with ▶.' },
    { name: 'THE SOLAR SYSTEM', kind: 'ATLAS', purpose: 'See the Sun\'s family out to its farthest known worlds.', size: 'about 4,000 AU across, on a scale that shrinks outward', draw: drawSolarScale,
      facts: 'Seen from above, with each step outward squeezed (1 AU is Earth\'s distance from the Sun). The Kuiper Belt begins at Neptune\'s orbit, about 30 AU out, and its main part ends around 50 AU; the scattered disk reaches nearly 1,000 AU, and Sedna swings from 76 to about 1,200 AU (NASA). Sunlight takes about 6 days to cross 1,000 AU, and the nearest star is still about 270,000 AU away. Search OUTER SOLAR SYSTEM for the whole story.' },
    { name: 'OUR NEIGHBOURHOOD', kind: 'ATLAS', purpose: 'Meet the nearest stars and the closest known planets.', size: 'about 13 light-years around the Sun', draw: drawNeighbourhood,
      facts: 'The nearest stars, seen from above the sky\'s north pole, distances to scale. Ringed stars have confirmed planets (NASA Exoplanet Archive): Proxima Centauri b, 4.2 light-years away, is the closest known exoplanet. Even Voyager 1 would need about 75,000 years to get there. The dashed line points toward Kepler\'s field, hundreds of times farther away.' },
    { name: 'THE MILKY WAY', kind: 'ATLAS', purpose: "See where the Sun and Kepler's field sit in our galaxy.", size: 'about 100,000 light-years across', draw: drawMilkyWay,
      facts: 'Our galaxy holds a few hundred billion stars. The Sun is about 26,700 light-years from the centre (GRAVITY 2019), in a small arm, the Orion Spur. Kepler\'s field is the tiny wedge: it looked a few thousand light-years along our arm. Illustration of the galaxy\'s shape (after NASA/JPL-Caltech): nobody has seen it from outside.' },
    { name: 'THE LOCAL GROUP', kind: 'ATLAS', purpose: "Meet our galaxy's family, the nearest galaxies.", size: 'about 6 million light-years shown', draw: drawLocalGroup,
      facts: 'Our galaxy\'s family: the Milky Way and Andromeda, the two giants, with Triangulum and dozens of small galaxies. Distances to scale (McConnachie 2012); the galaxies are drawn far bigger than life. Andromeda, 2.5 million light-years away, is the farthest thing most people can see with their own eyes. It is falling toward us; recent studies give about even odds that the two galaxies merge in the next 10 billion years.' },
    { name: 'LANIAKEA', kind: 'ATLAS', purpose: 'Find our cosmic address: the supercluster our galaxy belongs to.', size: 'about 520 million light-years across', draw: drawLaniakea,
      facts: 'Our supercluster, mapped in 2014 by how galaxies move (Tully et al., Nature): about 100,000 galaxies flowing toward a region called the Great Attractor. Laniakea is Hawaiian for "immeasurable heaven". The Virgo Cluster, about 54 million light-years away, is the nearest large cluster. Illustration of the flows.' },
    { name: 'THE OBSERVABLE UNIVERSE', kind: 'ATLAS', purpose: 'See the edge of what we can observe: the oldest light.', size: 'about 93 billion light-years across', draw: drawObservable,
      facts: 'Everything whose light has had time to reach us. The universe is 13.8 billion years old, but space has stretched while that light travelled, so the edge is now about 46 billion light-years away in every direction (Planck 2018). Galaxies gather along a cosmic web of filaments. At the edge glows the oldest light, the cosmic microwave background, from when the universe was 380,000 years old. Illustration.' },
  ];

  // The cosmic address strip (docs/plans/UNIVERSE_SECTORS.md section 8): where we are, smallest first; each step opens
  // its scale. Kepler's field looks a few thousand light-years along our arm, the Orion Spur.
  const ADDRESS = [['THE SUN', 1], ['NEAREST STARS', 2], ['ORION SPUR', 0], ['MILKY WAY', 3], ['LOCAL GROUP', 4], ['LANIAKEA', 5], ['OBSERVABLE UNIVERSE', 6]];
  let universeOn = false, sector = 1, lastUni = 0;
  const sectorLayers = new Map();   // the parts of each sector that never change, drawn once
  const uniButton = document.getElementById('universe'), uniNav = document.getElementById('uni-nav');
  const uniTitle = document.getElementById('uni-title'), uniFacts = document.getElementById('uni-facts');
  const uniPurpose = document.getElementById('uni-purpose'), uniAddress = document.getElementById('uni-address');
  uniAddress.innerHTML = ADDRESS.map(([name, i]) => `<li><button type="button" data-scale="${i}">${esc(name)}</button></li>`).join('');
  const uniPrev = document.getElementById('uni-in'), uniNext = document.getElementById('uni-out');
  const mapLegend = map.closest('.panel').querySelector('.legend');

  // ---- drawing helpers
  const uniText = (ctx, text, x, y, color) => {   // pixel text on a dark backing, kept on the canvas
    const w = textWidth(text);
    x = Math.round(Math.min(Math.max(1, x), UW - w - 1)); y = Math.round(Math.min(Math.max(1, y), UH - 6));
    ctx.fillStyle = 'rgba(7, 11, 26, 0.75)';
    ctx.fillRect(x - 1, y - 1, w + 2, 7);
    pixelText(ctx, text, x, y, color);
  };
  function labeller(ctx) {
    const boxes = [];
    const free = (x, y, w, h) => !boxes.some(([bx, by, bw, bh]) => x < bx + bw && bx < x + w && y < by + bh && by < y + h);
    return {
      reserve: (x, y, r = 2) => boxes.push([x - r, y - r, 2 * r + 1, 2 * r + 1]),
      put: (text, x, y, colour, r = 2) => {   // r: the size of the thing labelled
        const w = textWidth(text) + 2, h = 7;
        for (const [dx, dy] of [[r + 2, -3], [-w - r - 1, -3], [-w / 2, -r - 9], [-w / 2, r + 2]]) {
          const lx = Math.round(clamp(x + dx, 1, UW - w - 1)), ly = Math.round(clamp(y + dy, 1, UH - h - 1));
          if (!free(lx, ly, w, h)) continue;
          boxes.push([lx, ly, w, h]);
          uniText(ctx, text, lx + 1, ly + 1, colour);
          return true;
        }
        return false;
      },
    };
  }
  function starfield(put, seed, n, colours = ['#3a4370', '#5a6a9a', '#8090c0']) {
    for (let k = 0; k < n; k++) put(Math.floor(hash(`${seed}x${k}`) * UW), Math.floor(hash(`${seed}y${k}`) * UH), colours[k % colours.length]);
  }
  const sectorLayer = i => {
    if (!sectorLayers.has(i)) sectorLayers.set(i, layer(UW, UH, (put, ctx) => { ctx.fillStyle = '#070b1a'; ctx.fillRect(0, 0, UW, UH); SECTORS[i].draw(put, ctx); }));
    return sectorLayers.get(i);
  };
  function dashedLine(put, x0, y0, x1, y1, colour, on = 2, off = 2) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) if (k % (on + off) < on) put(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), colour);
  }
  function ring(put, cx, cy, r, colour, step = 3) {
    const n = Math.ceil(2 * Math.PI * r);
    for (let k = 0; k < n; k += step) put(Math.round(cx + r * Math.cos(k / r)), Math.round(cy + r * Math.sin(k / r)), colour);
  }

  // ---- 2: the Solar System from above, out to Sedna (SSR-5). Distances on a log scale, 1 to 2,000 AU; the planets'
  // orbits as circles, the regions' edges and Sedna's path (perihelion 76 AU, aphelion about 1,200) from NASA's Kuiper
  // Belt page, the same lines the OUTER SOLAR SYSTEM page quotes (47n-outer.js).
  function drawSolarScale(put, ctx) {
    starfield(put, 'ss', 40);
    const R = au => 8 + Math.log10(au) / Math.log10(2000) * 82;
    const at = (au, ang) => [Math.round(UCX + R(au) * Math.cos(ang)), Math.round(UCY - R(au) * Math.sin(ang))];
    const L = labeller(ctx);
    for (const [au, colour] of [[1, '#2f5f8f'], [5.2, '#5a4a3a'], [9.5, '#4a4530'], [19.2, '#2f4f5f'], [30.1, '#2f3f7f']]) ring(put, UCX, UCY, R(au), colour, au < 2 ? 2 : 3);
    for (let k = 0; k < 260; k++) {   // the Kuiper Belt's main part, 30 to 50 AU
      const [x, y] = at(30 + 20 * hash(`kb${k}`), hash(`kba${k}`) * 2 * Math.PI);
      put(x, y, k % 3 ? '#56708f' : '#8aa0c0');
    }
    for (let k = 0; k < 110; k++) {   // the scattered disk, thinning out to nearly 1,000 AU
      const [x, y] = at(50 * 20 ** (hash(`sd${k}`) ** 1.6), hash(`sda${k}`) * 2 * Math.PI);
      put(x, y, '#7a6a9a');
    }
    const a = (76 + 1200) / 2, e = (1200 - 76) / (1200 + 76), w = 2.4;   // Sedna's ellipse, perihelion toward w
    for (let k = 0; k < 360; k += 2) {
      const nu = k * Math.PI / 180, r = a * (1 - e * e) / (1 + e * Math.cos(nu));
      const [x, y] = at(r, w + nu);
      if (k % 6 < 4) put(x, y, '#d9785b');
    }
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [2, 0], [0, -1], [0, 2], [-1, 1], [2, 1], [1, -1], [1, 2]]) put(UCX + dx, UCY + dy, '#ffd34d');
    L.reserve(UCX, UCY, 3);
    ring(put, UCX, UCY, R(1000), '#1e2a55');
    L.put('SUN', UCX, UCY, '#ffd34d', 3);
    L.put('NEPTUNE', ...at(30.1, 0.5), '#6f86d6', 1);
    L.put('KUIPER BELT', ...at(40, -0.9), '#8aa0c0', 2);
    L.put('SCATTERED DISK', ...at(400, -2.3), '#a08ac0', 2);
    L.put('SEDNA', ...at(76, w), '#d9785b', 1);
    L.put('1000 AU', ...at(1000, 1.35), '#5a6a9a', 1);
  }

  // ---- 3: the Sun's neighbourhood (equatorial plane, seen from the north celestial pole)
  function drawNeighbourhood(put, ctx) {
    starfield(put, 'nb', 60);
    const s = 84 / (4.0 * LY_PC);   // pixels per light-year: 4 parsecs to the edge
    const at = (ra, dec, pc) => {
      const d = pc * LY_PC * Math.cos(dec * Math.PI / 180) * s, a = ra * Math.PI / 180;
      return [UCX + d * Math.cos(a), UCY - d * Math.sin(a)];
    };
    const L = labeller(ctx);
    for (const ly of [5, 10]) {
      ring(put, UCX, UCY, ly * s, '#1e2a55');
      L.put(`${ly} LY`, UCX - 9, UCY + ly * s - 2, '#5a6a9a');
    }
    const a = KEPLER_FIELD[0] * Math.PI / 180;
    dashedLine(put, UCX, UCY, UCX + 90 * Math.cos(a), UCY - 90 * Math.sin(a), '#7a5cc0');
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [2, 0], [0, -1], [0, 2]]) put(UCX + dx, UCY + dy, '#ffd34d');
    const stars = [
      ...NEAR_HOSTS.map(([name, ra, dec, pc]) => ({ name, xy: at(ra, dec, pc), host: true })),
      ...NEAR_STARS.map(([name, ra, dec, pc, colour]) => ({ name, xy: at(ra, dec, pc), colour })),
    ];
    for (const { xy: [x, y], host, colour } of stars) {
      put(Math.round(x), Math.round(y), host ? '#ffb070' : colour);
      if (host) ring(put, Math.round(x), Math.round(y), 2.5, '#4fd17a', 1);
      else put(Math.round(x) + 1, Math.round(y), colour);
      L.reserve(Math.round(x), Math.round(y), host ? 3 : 1);
    }
    L.reserve(UCX, UCY, 2);
    L.put('SUN', UCX, UCY, '#ffd34d', 3);
    L.put('TO KEPLER', UCX + 62 * Math.cos(a), UCY - 62 * Math.sin(a), '#b56cff');
    const order = ['PROXIMA', 'ALPHA CEN', 'BARNARD', 'SIRIUS', 'TAU CETI', 'EPS ERIDANI', 'WOLF 359', 'PROCYON', 'TEEGARDEN',
                   'LALANDE 21185', 'ROSS 128', 'GJ 887', 'EPS INDI', 'KAPTEYN', 'YZ CETI', 'GJ 1061', 'GL 725 A', 'GJ 15 A'];
    for (const name of order) {   // the best-known first; a label that doesn't fit is left out
      const st = stars.find(x => x.name === name);
      if (st) L.put(name, st.xy[0], st.xy[1], st.host ? '#4fd17a' : '#9aa6b8', st.host ? 3 : 1);
    }
  }

  // ---- 3: the Milky Way from above its north pole (illustration; Sun and Kepler's view to scale)
  const LY_PER_PX_MW = 50000 / 82;
  function drawMilkyWay(put, ctx) {
    starfield(put, 'mw', 50, ['#2a3360', '#3a4370']);
    for (let k = 0; k < 2200; k++) {   // the disk between the arms: faint, thinning outward
      const a = hash(`da${k}`) * Math.PI * 2, r = 82 * hash(`dr${k}`) ** 0.75;
      put(Math.round(UCX + r * Math.cos(a)), Math.round(UCY - r * Math.sin(a)), r < 40 ? '#3a4a80' : '#2a3666');
    }
    // Trailing spiral arms (the galaxy turns clockwise seen from the north): log spirals, pitch about 12 degrees.
    const arms = [[0.3, 1, '#9fc4e8'], [Math.PI + 0.3, 1, '#9fc4e8'], [Math.PI / 2 + 0.6, 0.55, '#6a8cba'], [-Math.PI / 2 + 0.6, 0.55, '#6a8cba']];
    for (const [theta0, weight, colour] of arms) {
      for (let k = 0; k < 2600 * weight; k++) {
        const r = 9 + 72 * hash(`arm${theta0}${k}`) ** 0.8, theta = theta0 + Math.log(r / 9) / Math.tan(12 * Math.PI / 180) * 0.32;
        const spread = (hash(`sp${theta0}${k}`) - 0.5) * (2 + r * 0.09);
        const x = UCX + (r + spread) * Math.cos(theta), y = UCY - (r + spread) * Math.sin(theta);
        put(Math.round(x), Math.round(y), hash(`c${k}${theta0}`) < 0.12 ? '#ffd9e8' : colour);
      }
    }
    for (let k = 0; k < 1400; k++) {   // the bulge and bar, tilted about 27 degrees to the Sun-centre line
      const u = (hash(`bx${k}`) - 0.5) * 2, v = (hash(`by${k}`) - 0.5) * 2;
      if (u * u + v * v * 9 > 1) continue;
      const bx = u * 22, by = v * 22, t = (90 - 27) * Math.PI / 180;
      put(Math.round(UCX + bx * Math.cos(t) - by * Math.sin(t)), Math.round(UCY - bx * Math.sin(t) - by * Math.cos(t)), k % 5 ? '#fff1b0' : '#ffc93c');
    }
    const sunY = UCY + 26700 / LY_PER_PX_MW;   // the Sun, below the centre
    // Kepler's field: galactic longitude about 76 degrees (toward the turning direction, here to the left), about
    // 5,000 light-years deep for nine stars in ten: a wedge a few pixels long.
    const l = 76.3 * Math.PI / 180, len = Math.max(6, 5400 / LY_PER_PX_MW);
    for (let k = 1; k <= len; k++) for (let w = -k * 0.35; w <= k * 0.35; w += 0.5) {
      put(Math.round(UCX - Math.sin(l) * k - Math.cos(l) * w), Math.round(sunY - Math.cos(l) * k + Math.sin(l) * w), '#b56cff');
    }
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(UCX + dx, Math.round(sunY) + dy, '#ffd34d');
    uniText(ctx, 'SUN', UCX + 4, sunY + 2, '#ffd34d');
    uniText(ctx, 'KEPLER', UCX - 36, sunY - 9, '#b56cff');
    uniText(ctx, 'CENTRE', UCX - 11, UCY - 30, '#fff1b0');
  }

  // ---- 4: the Local Group (galactic coordinates from above the Milky Way's north pole; distances to scale)
  function drawLocalGroup(put, ctx) {
    starfield(put, 'lg', 40, ['#2a3360', '#3a4370']);
    const s = 82 / 3.0;   // pixels per million light-years
    const at = (l, b, d) => { const r = d * Math.cos(b * Math.PI / 180) * s, a = l * Math.PI / 180; return [UCX - r * Math.sin(a), UCY - r * Math.cos(a)]; };
    const L = labeller(ctx);
    for (const mly of [1, 2, 3]) {
      ring(put, UCX, UCY, mly * s, '#1e2a55');
      if (mly < 3) L.put(`${mly} MLY`, UCX - 12, UCY + mly * s - 2, '#5a6a9a');
    }
    const galaxy = (x, y, r, tilt, colour, core) => {
      for (let k = 0; k < r * r * 9; k++) {
        const a = hash(`g${x}${k}`) * Math.PI * 2, d = r * hash(`h${y}${k}`) ** 0.7;
        const gx = d * Math.cos(a), gy = d * Math.sin(a) * tilt;
        put(Math.round(x + gx), Math.round(y + gy), d < r * 0.35 ? core : colour);
      }
    };
    galaxy(UCX, UCY, 4, 1, '#9fc4e8', '#fff1b0');
    L.reserve(UCX, UCY, 4);
    const placed = LOCAL_GROUP.map(([name, l, b, d, size]) => {
      const [x, y] = at(l, b, d);
      if (size >= 4) galaxy(x, y, size, 0.45, '#9fc4e8', '#fff1b0');
      else if (size >= 2) galaxy(x, y, size, 0.8, '#7f95c8', '#d6e8f8');
      else put(Math.round(x), Math.round(y), '#9fc4e8');
      L.reserve(Math.round(x), Math.round(y), size);
      return [name, x, y, size];
    });
    L.put('MILKY WAY', UCX, UCY, '#ffd34d', 5);
    for (const [name, x, y, size] of placed) if (name && !['LMC', 'SMC'].includes(name)) L.put(name, x, y, '#c8d0ff', size + 1);
    L.put('MAGELLANIC CLOUDS', UCX - 4, UCY - 6, '#c8d0ff');
  }

  // ---- 5: Laniakea (illustration: galaxies streaming toward the Great Attractor)
  function drawLaniakea(put, ctx) {
    const gax = UCX + 18, gay = UCY + 8;   // the Great Attractor
    for (let k = 0; k < 520; k++) {   // flow lines: start on the basin's edge, curl inward
      let x = UCX + Math.cos(k * 2.399) * 88 * (0.55 + 0.45 * hash(`la${k}`)), y = UCY + Math.sin(k * 2.399) * 80 * (0.55 + 0.45 * hash(`lb${k}`));
      for (let step = 0; step < 60; step++) {
        const dx = gax - x, dy = gay - y, d = Math.hypot(dx, dy);
        if (d < 3) break;
        x += dx / d * 1.3 - dy / d * 0.35; y += dy / d * 1.3 + dx / d * 0.35;
        if (step % 3 === 0) put(Math.round(x), Math.round(y), step < 20 ? '#2a3a70' : step < 40 ? '#3f5aa0' : '#6a8ad0');
      }
    }
    for (let k = 0; k < 160; k++) {   // galaxies along the streams
      const a = hash(`lg${k}`) * Math.PI * 2, r = 85 * hash(`lr${k}`) ** 0.6;
      put(Math.round(UCX + r * Math.cos(a)), Math.round(UCY + r * Math.sin(a) * 0.92), k % 4 ? '#c8d0ff' : '#fff1b0');
    }
    for (let k = 0; k < 30; k++) put(Math.round(gax + (hash(`ga${k}`) - 0.5) * 9), Math.round(gay + (hash(`gb${k}`) - 0.5) * 7), '#ffd9a0');
    const lgx = UCX - 46, lgy = UCY - 22, s = 170 / 520;   // the Local Group, and Virgo about 54 million light-years away
    for (let k = 0; k < 24; k++) put(Math.round(lgx + 54 * s + (hash(`v${k}`) - 0.5) * 6), Math.round(lgy + (hash(`w${k}`) - 0.5) * 5), '#fff1b0');
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(lgx + dx, lgy + dy, '#ffd34d');
    uniText(ctx, 'YOU ARE HERE', lgx - 22, lgy - 9, '#ffd34d');
    uniText(ctx, 'VIRGO', lgx + 54 * s - 8, lgy + 5, '#fff1b0');
    uniText(ctx, 'GREAT ATTRACTOR', gax - 28, gay + 7, '#ffd9a0');
    ring(put, UCX, UCY, 89, '#3a2a7a', 4);
  }

  // ---- 6: the observable universe (illustration: the cosmic web, the oldest light at the edge)
  function drawObservable(put, ctx) {
    const R = 86, nodes = [];
    for (let k = 0; k < 120; k++) {
      const a = hash(`on${k}`) * Math.PI * 2, r = R * 0.92 * Math.sqrt(hash(`or${k}`));
      nodes.push([UCX + r * Math.cos(a), UCY + r * Math.sin(a)]);
    }
    for (const [i, [x0, y0]] of nodes.entries()) {   // filaments: each knot links to its two nearest
      const near = nodes.map(([x, y], j) => [Math.hypot(x - x0, y - y0), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 2);
      for (const [d, j] of near) {
        const [x1, y1] = nodes[j];
        for (let t = 0; t <= d; t += 1.2) if (hash(`f${i}${j}${t}`) < 0.55) put(Math.round(x0 + (x1 - x0) * t / d), Math.round(y0 + (y1 - y0) * t / d), '#2f3d7e');
      }
      for (let k = 0; k < 4; k++) put(Math.round(x0 + (hash(`k${i}${k}`) - 0.5) * 4), Math.round(y0 + (hash(`l${i}${k}`) - 0.5) * 4), k % 2 ? '#c8d0ff' : '#ffd9e8');
    }
    const CMB = ['#2a4fb0', '#3f7fd0', '#7fbfe0', '#e0c070', '#e08a3c', '#b04a2a'];   // the oldest light, mottled
    for (let y = 0; y < UH; y++) for (let x = 0; x < UW; x++) {
      const d = Math.hypot(x - UCX, y - UCY);
      if (d >= R && d < R + 5) put(x, y, CMB[Math.floor(hash(`cmb${Math.floor(x / 2)}_${Math.floor(y / 2)}`) * CMB.length)]);
    }
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(UCX + dx, UCY + dy, '#ffd34d');
    uniText(ctx, 'YOU ARE HERE', UCX - 22, UCY + 5, '#ffd34d');
    uniText(ctx, 'OLDEST LIGHT', UCX - 22, 2, '#e0c070');
  }

  // ---- lost in orbit: a flare that is really an astronaut
  const forceAstronaut = /[?&]astronaut\b/.test(location.search);

  let flare = null, nextFlare = 0, caught = 0;
  function planFlare(now) { nextFlare = now + (forceAstronaut ? 300 : 20_000 + Math.random() * 50_000); }
  function updateFlare(now) {
    if (!flare && now >= nextFlare) {
      const fromLeft = Math.random() < 0.5, y0 = 30 + Math.random() * (UH - 60);
      flare = { born: now, x0: fromLeft ? -4 : UW + 4, y0, vx: (fromLeft ? 1 : -1) * UW / 16_000, vy: (Math.random() - 0.5) * 0.002 };
    }
    if (flare && (now - flare.born > 16_000)) { flare = null; planFlare(now); }
    if (flare) {
      const t = now - flare.born;
      flare.x = flare.x0 + flare.vx * t; flare.y = flare.y0 + flare.vy * t;
      uniCanvas.dataset.flare = `${Math.round(flare.x)},${Math.round(flare.y)}`;
    } else delete uniCanvas.dataset.flare;
  }
  function drawFlare(now) {
    if (caught && now - caught < 4000) {   // caught: the astronaut, big, tumbling slowly
      const spin = REDUCED_MOTION ? 0 : (now - caught) / 900, cx = UCX, cy = UCY;
      uctx.fillStyle = 'rgba(7, 11, 26, 0.78)';   // the sector dims, so the astronaut and the words stand out
      uctx.fillRect(0, 0, UW, UH);
      drawAstronaut(uctx, cx, cy, spin, 1.5);
      for (let k = 0; k < 20; k++) { uctx.fillStyle = '#4a5590'; uctx.fillRect(Math.round(cx + 8 + k * 2), Math.round(cy + 6 + Math.sin(k / 3 + now / 300) * 3), 1, 1); }
      uniText(uctx, 'LOST IN ORBIT', UCX - 25, UCY + 30, '#ff9a3c');
      return;
    }
    if (!flare) return;
    const x = Math.round(flare.x), y = Math.round(flare.y), big = REDUCED_MOTION || Math.sin(now / 160) > 0;
    uctx.fillStyle = '#ffffff';
    uctx.fillRect(x, y, 1, 1);
    uctx.fillStyle = '#9fd8ff';
    for (const k of big ? [1, 2, 3] : [1, 2]) { uctx.fillRect(x - k, y, 1, 1); uctx.fillRect(x + k, y, 1, 1); uctx.fillRect(x, y - k, 1, 1); uctx.fillRect(x, y + k, 1, 1); }
  }

  // ---- the view
  function drawUniverse(now) {
    if (!universeOn || sector === 0) return;
    uctx.imageSmoothingEnabled = false;
    uctx.drawImage(sectorLayer(sector), 0, 0);
    updateFlare(now);
    drawFlare(now);
  }
  const sectorsSeen = new Set();
  function showSector(i) {
    sector = clamp(i, 0, SECTORS.length - 1);
    const s = SECTORS[sector], inMap = sector === 0;
    sectorsSeen.add(sector);
    if (sectorsSeen.size === SECTORS.length) achieve('cosmic-zoom');
    map.hidden = !inMap; uniCanvas.hidden = inMap;
    hoverLine.hidden = !inMap; mapLegend.hidden = !inMap;
    uniTitle.textContent = `SCALE ${sector + 1} / ${SECTORS.length} · ${s.name}`;
    uniPurpose.textContent = `${s.kind} · ${s.purpose}`;
    uniAddress.querySelectorAll('button').forEach(b => {
      const here = Number(b.dataset.scale) === sector;
      b.classList.toggle('here', here);
      if (here) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    });
    uniFacts.textContent = `${s.size}. ${s.facts}`;
    uniPrev.disabled = sector === 0; uniNext.disabled = sector === SECTORS.length - 1;
    uniCanvas.setAttribute('aria-label', `${s.name}, ${s.size}. ${s.facts}`);
    map.closest('.panel').querySelector('h2').textContent = inMap ? 'THE KEPLER FIELD' : 'THE UNIVERSE';
    wake();
  }
  function setUniverse(on) {
    universeOn = on;
    uniButton.setAttribute('aria-pressed', String(on));
    uniNav.hidden = !on; uniFacts.hidden = !on; uniPurpose.hidden = !on; uniAddress.hidden = !on;
    for (const id of ['zoom-in', 'zoom-out', 'depth', 'ccd']) document.getElementById(id).disabled = on;
    if (on) {
      if (!nextFlare) planFlare(performance.now());
      showSector(1);   // the Solar System, then outward
      uniCanvas.focus({ preventScroll: true });
    } else {
      map.hidden = false; uniCanvas.hidden = true; hoverLine.hidden = false; mapLegend.hidden = false;
      map.closest('.panel').querySelector('h2').textContent = depth ? 'SIDE VIEW FROM EARTH' : 'THE KEPLER FIELD';
      renderBase();
    }
  }
  uniButton.addEventListener('click', () => setUniverse(!universeOn));
  uniPrev.addEventListener('click', () => showSector(sector - 1));
  uniAddress.addEventListener('click', e => {
    const b = e.target.closest('button[data-scale]');
    if (b) showSector(Number(b.dataset.scale));
  });
  uniNext.addEventListener('click', () => showSector(sector + 1));
  uniCanvas.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowUp: 1, '+': 1, '=': 1, ArrowLeft: -1, ArrowDown: -1, '-': -1, _: -1 }[e.key];
    if (step == null) return;
    e.preventDefault();
    showSector(sector + step);
    if (sector === 0) map.focus({ preventScroll: true });
  });
  uniCanvas.addEventListener('click', e => {
    if (!flare) return;
    const r = uniCanvas.getBoundingClientRect(), x = (e.clientX - r.left) * UW / r.width, y = (e.clientY - r.top) * UH / r.height;
    if (Math.hypot(x - flare.x, y - flare.y) > 9) return;
    flare = null; caught = performance.now(); planFlare(caught + 30_000);
    toast('egg', 'LOST IN ORBIT', 'That flare was an astronaut, drifting across the universe. Hang on, a ship is on its way.');
    achieve('lost-in-orbit');
    wake();
  });

  // ---------------------------------------------------------------- animation loop
  // Power savers: the system view runs at 30 fps (pixel art looks the same), the map at ~8 fps;
  // a canvas scrolled out of sight isn't drawn; with both out of sight, or after a few idle minutes,
  // the loop stops completely and the last frame stays on screen. Any interaction wakes it.
  // (Browsers already pause it in hidden tabs.)
  const MAP_MS = 120, IDLE_MS = 3 * 60 * 1000;
  let SYSTEM_MS = 1000 / 30;   // Animation menu: 60 / 30 / 15 fps, or off (one still frame per change)
  const fpsMenu = document.getElementById('fps');
  fpsMenu.addEventListener('change', () => {
    const fps = Number(fpsMenu.value);
    if (fps === 15) achieve('eco');
    SYSTEM_MS = fps ? 1000 / fps : Infinity;
    wake();
  });
  const onScreen = new Map([[map, true], [sys, true], [uniCanvas, false]]);
  let lastMap = 0, lastSys = 0, lastUniverse = 0, lastActive = performance.now(), running = false;

  function frame(now) {
    const visible = onScreen.get(map) || onScreen.get(sys) || onScreen.get(uniCanvas) || landingOpen();
    if (!visible || now - lastActive > IDLE_MS) { running = false; return; }
    if (SYSTEM_MS === Infinity) {   // animation off: draw the current state once, then sleep until something changes
      drawMap(now);
      drawUniverse(now);
      drawSystem(0);
      drawBackdrop(now, true);
      drawLandingCamp(now, true);
      running = false;
      return;
    }
    if (onScreen.get(map) && now - lastMap >= MAP_MS) { drawMap(now); drawHeaderEmblem(now); lastMap = now; }
    if (onScreen.get(uniCanvas) && now - lastUniverse >= MAP_MS) { drawUniverse(now); lastUniverse = now; }   // 56-universe.js
    drawBackdrop(now);   // the night sky behind the page (55-backdrop.js; ~8 fps, still with reduced motion)
    drawLandingCamp(now);   // the landing's camp while it is open (49l-campsite.js; ~9 fps, still with reduced motion)
    if (onScreen.get(sys) && now - lastSys >= SYSTEM_MS) {
      drawSystem(now / 1000);
      lastSys = now;
      if (scene && !scene.custom && !scene.mystery && now - sceneSince > 120_000) achieve('patient');
    }
    requestAnimationFrame(frame);
  }
  function wake() {
    lastActive = performance.now();
    if (!running) { running = true; requestAnimationFrame(frame); }
  }
  for (const evt of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll', 'focusin']) {
    window.addEventListener(evt, wake, { passive: true, capture: true });
  }
  // Browsers may throw away the pixels of off-screen canvases (our cached layers) while the tab is
  // in the background or after a graphics reset; the cached layers are then blank. Redraw them
  // whenever the page comes back, or the browser says it restored a canvas. Cheap: a few ms.
  function refreshLayers() {
    renderBase();
    if (liveScene()) layout();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    refreshLayers();
    wake();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) { refreshLayers(); wake(); } });
  for (const canvas of [map, sys, base]) canvas.addEventListener('contextrestored', () => { refreshLayers(); wake(); });
  window.addEventListener('hashchange', wake);
  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      for (const e of entries) onScreen.set(e.target, e.isIntersecting);
      if (onScreen.get(map) || onScreen.get(sys) || onScreen.get(uniCanvas)) wake();
    });
    watcher.observe(map);
    watcher.observe(sys);
    watcher.observe(uniCanvas);
  }
  drawMap(0);
  drawSystem(0);
  wake();
  // Ready: the loading screen (index.html) fades out, if it ever showed, and goes.
  const loadingScreen = document.getElementById('loading');
  if (loadingScreen) {
    loadingScreen.classList.add('done');
    setTimeout(() => loadingScreen.remove(), 350);
  }
  // "TAKE ME SOMEWHERE" buttons (the empty screen, NO SIGNAL): the dice.
  info.addEventListener('click', e => { if (e.target.closest('[data-random]')) document.getElementById('random').click(); });
})();
