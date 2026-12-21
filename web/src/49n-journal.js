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
