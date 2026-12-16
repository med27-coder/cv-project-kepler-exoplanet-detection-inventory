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
