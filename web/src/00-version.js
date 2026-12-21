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
