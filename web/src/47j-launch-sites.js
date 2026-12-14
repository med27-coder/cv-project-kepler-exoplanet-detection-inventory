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
    place: 'Launch Complex 39A in Florida, and Starbase in Texas', query: /^(the )?(spacex|space x|starbase|falcon 9|falcon heavy|tesla|roadster|starman)$/i,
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
  if (updateHash) history.replaceState(null, '', '#' + encodeURIComponent(s.hash));
}
