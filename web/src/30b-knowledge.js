// The observatory's notes on each world (OD-001, docs/plans/OBSERVATORY_DEPTH.md): what knowledge/ has computed
// (why it matters, Star Gazer's notes, Colossus's review, a debate between them, similar worlds), each with the
// sources it was computed from. data/knowledge/NN.js loads on demand, the same chunk number as the system's details
// (scripts/knowledge/export_knowledge_web.py). Nothing here is reviewed by a person yet, and the card says so.
const KNOWLEDGE = new Map();          // planet or candidate name -> its entry
const KNOWLEDGE_SOURCES = new Map();  // source id -> [name, link]
const knowledgeLoads = new Map();     // chunk number -> Promise
window.STARMAP_KNOWLEDGE = (k, body) => {
  for (const [id, src] of Object.entries(body.sources)) KNOWLEDGE_SOURCES.set(id, src);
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
  return `<details class="kb-world"${open ? ' open' : ''}>
      <summary>${esc(name)}${e.why ? ` · ${esc(e.why[0][0].toUpperCase())}` : ''}</summary>
      ${why}${sg}${co}${e.debate ? knowledgeDebate(e.debate) : ''}${like}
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
    slot.innerHTML = `<h3 class="facts-title">THE OBSERVATORY'S NOTES</h3>
      ${worlds.map(([name, e], i) => knowledgeWorld(name, e, i === Math.max(first, 0))).join('')}`;
    slot.querySelectorAll('button[data-world]').forEach(b =>
      b.addEventListener('click', () => lookup(b.dataset.world)));
  }, () => {});
}
