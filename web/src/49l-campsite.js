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
