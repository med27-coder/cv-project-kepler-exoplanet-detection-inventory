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
  const src = s => `<a href="${esc(solar.sources[s][1])}" target="_blank" rel="noopener noreferrer">${esc(solar.sources[s][0])}</a>`;
  const rows = list.map(m => {
    if (m.egg && !progress.eggs[m.egg]) {
      return `<li><b>???</b>: a craft still to be found, arriving in ${esc(m.arrives)}.</li>`;
    }
    const said = m.lines.length ? m.lines.map(l => `"${esc(l)}"`).join(' ') : esc(m.plain);
    return `<li><b>${esc(m.craft)}</b>, arriving in ${esc(m.arrives)}: ${said} <span class="note">(${src(m.source)})</span></li>`;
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
