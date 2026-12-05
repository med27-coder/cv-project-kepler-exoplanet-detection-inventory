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
window.STARMAP_KNOWLEDGE = (k, body) => {
  for (const [id, src] of Object.entries(body.sources)) KNOWLEDGE_SOURCES.set(id, src);
  for (const [id, ref] of Object.entries(body.refs || {})) KNOWLEDGE_REFS.set(id, ref);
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
      ${why}${sg}${co}${e.debate ? knowledgeDebate(e.debate) : ''}${ms}${tl}${like}${story}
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
    slot.querySelectorAll('button[data-world]').forEach(b =>
      b.addEventListener('click', () => lookup(b.dataset.world)));
  }, () => {});
}
