// ---------------------------------------------------------------- the explorer profile (the rank in the header opens it)
// docs/plans/EXPLORER_JOURNEY.md D and D2: progress first, icons second. The header keeps "who am I, how far
// along": the rank emblem, its name, the bar, the count and the percentage; the badges and showcase trophies move
// here. The profile's status panel says what was earned last, the rarest find (by the game's own tiers: there are
// no player statistics), the closest achievement that isn't secret (so no spoilers) and the collection focus; then
// a bar for each group of achievements, where unfound secrets show only as "+ ?". The explorer's identity: a
// favourite world (the ☆ beside each planet in a system's table) and an optional motto, both on the card. The
// pace row (KF-014, explorerStats) counts days and finds from the dated parts of the progress only.

const TIER_RANK = { common: 0, rare: 1, epic: 2, secret: 3, legend: 4 };

function achievementGroups() {   // [{ name, earned, open, hidden }]: open = not secret; hidden = unfound secrets
  const groups = new Map();
  for (const a of ACHIEVEMENTS) {
    if (a.id === 'star-gazer') continue;   // the final mission has its own card
    const g = groups.get(a.g) || { name: a.g, earned: 0, open: 0, hidden: 0 };
    const on = Boolean(progress.ach[a.id]);
    if (on) g.earned++;
    if (!a.secret || on) g.open++;
    else g.hidden++;
    groups.set(a.g, g);
  }
  return [...groups.values()];
}

function suggestedNext() {   // the unearned, non-secret achievement to try next: the next step of one already earned
  // (48e-achievement-meta.js) first, then the one closest to done (a counted one first)
  const chained = new Set([...ACH_META].filter(([id]) => progress.ach[id]).flatMap(([, m]) => m.next));
  let best = null, bestScore = -1;
  for (const a of ACHIEVEMENTS) {
    if (progress.ach[a.id] || a.secret || a.id === 'star-gazer') continue;   // the final mission is the mountain, not a next step
    const p = achProgress(a), score = (chained.has(a.id) ? 1 : 0) + (p && p[1] ? p[0] / p[1] : 0) / 2;
    if (score > bestScore) { best = { a, p }; bestScore = score; }
  }
  return best;
}

// KF-014: the explorer's pace, from the dated parts of the saved progress only (nothing leaves the browser).
// Systems and stars carry no dates, so "per day" for them is over the days since the first find.
function explorerStats(now = Date.now()) {
  const finds = [...Object.values(progress.ach), ...Object.values(progress.eggs)].filter(d => DATE.test(String(d)));
  const days = new Set([...finds, ...progress.astroDays,
                        ...Object.values(progress.calls).map(c => (Array.isArray(c) ? c[1] : '')),
                        progress.daily.last].filter(d => DATE.test(String(d))));
  const first = [...days].sort()[0];
  const span = first ? Math.max(1, Math.floor((now - Date.parse(first)) / 86_400_000) + 1) : 0;
  const tally = {};
  for (const a of ACHIEVEMENTS) if (progress.ach[a.id] && a.id !== 'star-gazer') tally[a.g] = (tally[a.g] || 0) + 1;
  const favourite = Object.entries(tally).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
  return { activeDays: days.size, span, finds: finds.length,
           perActiveDay: days.size ? finds.length / days.size : 0,
           last30: finds.filter(d => now - Date.parse(d) <= 30 * 86_400_000).length,
           starsPerDay: span ? gazeCount() / span : 0, favourite: favourite ? favourite[0] : '' };
}

function profileStatus() {
  const earned = ACHIEVEMENTS.filter(a => progress.ach[a.id]);
  const byDate = [...earned].sort((x, y) => progress.ach[y.id].localeCompare(progress.ach[x.id]) || x.title.localeCompare(y.title));
  const rarest = [...earned].sort((x, y) => TIER_RANK[y.tier] - TIER_RANK[x.tier]
    || progress.ach[x.id].localeCompare(progress.ach[y.id]))[0] || null;
  // the focus: the group earned most in the last 30 days of play, or over all time
  const last = byDate[0] ? Date.parse(progress.ach[byDate[0].id]) : 0, tally = {};
  for (const a of earned) if (a.id !== 'star-gazer' && last - Date.parse(progress.ach[a.id]) <= 30 * 86_400_000) tally[a.g] = (tally[a.g] || 0) + 1;
  const focus = Object.entries(tally).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
  const dates = [...Object.values(progress.ach), ...Object.values(progress.eggs),
                 ...Object.values(progress.calls).map(c => (Array.isArray(c) ? c[1] : ''))].filter(d => DATE.test(String(d)));
  return { earned: earned.length, newest: byDate[0] || null, rarest, next: suggestedNext(), focus: focus ? focus[0] : '',
           since: dates.sort()[0] || '' };
}

function renderProfile() {
  const pane = document.getElementById('pane-profile');
  const i = rankIndex(), st = profileStatus(), total = ACHIEVEMENTS.length, pct = Math.round(100 * st.earned / total);
  const next = nextStage(), ps = predictionStats(), badges = earnedBadges(), xs = explorerStats();
  const showcase = progress.showcase.filter(id => progress.ach[id]);
  const tile = (value, label) => `<div class="dash-tile"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
  const nextText = st.next ? st.next.a.title + (st.next.p ? ` · ${st.next.p[0]} / ${st.next.p[1]}` : '') : 'NOTHING LEFT IN SIGHT';
  pane.innerHTML = `
    <div class="profile-head">
      <canvas width="16" height="16" data-stage="${i}" class="profile-emblem" aria-hidden="true"></canvas>
      <div class="profile-rank">
        <b>${esc(rankName(i))}</b>
        <span class="profile-track" aria-hidden="true"><span class="profile-bar"></span></span>
        <span>${st.earned} / ${total} ACHIEVEMENTS · ${pct}%</span>
        <span class="note">${esc(STAGES[i].about)}${next ? ` Next: ${esc(next.stage.name)} in ${esc(plural(next.left, 'achievement'))}.` : ''}</span>
      </div>
    </div>
    <div class="profile-identity">
      <p><span class="profile-label">FAVOURITE WORLD</span> <b>${progress.favoriteWorld ? esc(progress.favoriteWorld) : 'NONE YET'}</b>
        <span class="note">${progress.favoriteWorld ? '' : 'Pick one with the ☆ beside any planet in a system\'s table.'}</span></p>
      <label class="profile-label" for="profile-motto">MOTTO</label>
      <input id="profile-motto" type="text" maxlength="40" spellcheck="false" autocomplete="off"
        placeholder="Every star has a story." value="${esc(progress.motto)}">
      <span class="note" id="profile-motto-note">Optional: letters, digits, spaces and . , - / ? % :</span>
    </div>
    <div class="dash" aria-label="Your status">
      ${tile(st.newest ? st.newest.title : 'NONE YET', 'NEWEST')}
      ${tile(st.rarest ? st.rarest.title : 'NONE YET', st.rarest ? `RAREST · ${TIERS[st.rarest.tier].name}` : 'RAREST')}
      ${tile(nextText, 'SUGGESTED NEXT')}
      ${tile(st.focus || 'NONE YET', 'COLLECTION FOCUS')}
    </div>
    <div class="dash" aria-label="Your journey">
      ${tile(String(progress.systems.length), 'SYSTEMS OPENED')}
      ${tile(`${fmt(gazeCount())} / ${fmt(gazeTotal())}`, 'STARS SEEN')}
      ${tile(ps.calls ? `${ps.right} / ${ps.right + ps.wrong}` : '0', ps.calls ? `CALLS RIGHT · ${ps.waiting} WAITING` : 'CALLS MADE')}
      ${tile(st.since ? niceDate(st.since) : 'TODAY', 'EXPLORING SINCE')}
    </div>
    <div class="dash" aria-label="Your pace">
      ${tile(`${xs.activeDays} / ${xs.span}`, 'ACTIVE DAYS / DAYS SINCE THE FIRST')}
      ${tile(xs.perActiveDay.toFixed(1), 'FINDS PER ACTIVE DAY')}
      ${tile(String(xs.last30), 'FINDS IN THE LAST 30 DAYS')}
      ${tile(xs.starsPerDay.toFixed(1), 'STARS SEEN PER DAY')}
      ${tile(xs.favourite || 'NONE YET', 'FAVOURITE GROUP')}
    </div>
    <h3 class="profile-h">COLLECTION</h3>
    <ul class="profile-groups">${achievementGroups().map(g => `<li>
        <span class="profile-group">${esc(g.name)}</span>
        <span class="profile-track" aria-hidden="true"><span class="profile-bar" data-share="${g.earned / (g.open + g.hidden)}"></span></span>
        <span class="profile-count">${g.earned} / ${g.open}${g.hidden ? ' + ?' : ''}</span></li>`).join('')}</ul>
    <h3 class="profile-h">BADGES AND SHOWCASE</h3>
    <p class="profile-shelf">${badges.length || showcase.length
      ? badges.map(g => `<canvas width="16" height="16" data-badge="${esc(g)}" title="${esc(BADGES[g].name)}"></canvas>`).join('')
        + showcase.map(id => `<canvas width="16" height="16" data-trophy="${esc(id)}" title="${esc(ACH.get(id)?.title || '')}"></canvas>`).join('')
      : '<span class="status">A badge comes with every achievement of a group; pick showcase trophies in the collection.</span>'}</p>
    <h3 class="profile-h">EXPLORER CARD</h3>
    <div class="profile-card"></div>
    <p class="profile-links">
      <button type="button" class="ghost" id="profile-card-dl">DOWNLOAD MY EXPLORER CARD</button>
      <button type="button" class="ghost" data-go="ach">VIEW COLLECTION</button>
      <button type="button" class="ghost" data-go="log">CAPTAIN'S LOG</button>
      <button type="button" class="ghost" data-go="pred">PREDICTIONS</button></p>
`;
  pane.querySelector('.profile-head .profile-bar').style.width = `${pct}%`;
  pane.querySelectorAll('.profile-groups .profile-bar').forEach(b => { b.style.width = `${Math.round(100 * Number(b.dataset.share))}%`; });
  pane.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const tab = document.getElementById(`tab-${b.dataset.go}`);
    tab.hidden = false;
    tab.focus();
    showTab(b.dataset.go);
  }));
  const card = explorerCard();   // 49d-connect.js
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', 'Your explorer card, as it downloads');
  pane.querySelector('.profile-card').append(card);
  pane.querySelector('#profile-card-dl').addEventListener('click', shareCard);
  const motto = pane.querySelector('#profile-motto'), mottoNote = pane.querySelector('#profile-motto-note');
  motto.addEventListener('change', () => {
    const v = motto.value.trim().replace(/\s+/g, ' ');
    if (!MOTTO.test(v)) { mottoNote.textContent = 'Not saved: the card can draw only letters, digits, spaces and . , - / ? % :'; return; }
    progress.motto = v;
    saveProgress();
    mottoNote.textContent = v ? 'Saved. It is on your explorer card.' : 'Motto cleared.';
    const old = pane.querySelector('.profile-card canvas'), card = explorerCard();
    card.setAttribute('role', 'img');
    card.setAttribute('aria-label', 'Your explorer card, as it downloads');
    old.replaceWith(card);
  });
  paintRankArt(pane);
}

// The ☆ beside each planet in a system's table (30-info.js): one favourite world; clicking it again clears it.
document.getElementById('info').addEventListener('click', e => {
  const b = e.target.closest('button.fav[data-fav]');
  if (!b || !FAVORITE.test(b.dataset.fav)) return;
  progress.favoriteWorld = progress.favoriteWorld === b.dataset.fav ? '' : b.dataset.fav;
  saveProgress();
  document.querySelectorAll('#info button.fav').forEach(x => {
    const on = x.dataset.fav === progress.favoriteWorld;
    x.textContent = on ? '★' : '☆';
    x.setAttribute('aria-pressed', String(on));
  });
});
