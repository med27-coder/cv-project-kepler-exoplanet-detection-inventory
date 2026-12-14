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
