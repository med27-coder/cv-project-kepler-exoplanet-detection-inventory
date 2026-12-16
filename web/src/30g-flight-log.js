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
