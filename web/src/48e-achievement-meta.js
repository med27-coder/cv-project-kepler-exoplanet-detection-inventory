// ---------------------------------------------------------------- achievement metadata (KF-013)
// docs/plans/KNOWLEDGE_FOUNDATIONS.md: each achievement's difficulty (its trophy tier), category (its group), the
// worlds it is about, the achievements related to it and the ones that naturally come next. A chain is steps of
// the same kind, in order; siblings are the same kind in no order. Secret achievements are never in a chain or a
// sibling list, so nothing here names one (tests/test_web_data.py checks). Rarity among explorers would need the
// account database's counts, which are not online, so it is not computed here.

const ACH_CHAINS = [
  ['first-light', 'star-hopper', 'census'],
  ['first-call', 'prophet', 'seer'],
  ['cassandra', 'contrarian'],
  ['comet-catcher', 'tail-chaser'],
  ['rock-hound', 'asteroid-catcher'],
  ['shooting-star', 'meteor-catcher'],
  ['daily', 'streak'],
  ['curious', 'mission-control', 'grand-tour'],
  ['first-outfit', 'visiting-hours'],
  ['first-outfit', 'rare-threads', 'runway'],
  ['first-outfit', 'walk-in-closet', 'space-wardrobe'],
  ['lunar-drivers', 'rover-roster'],
  ['red-fleet', 'rover-roster'],
  ['meet-star-gazer', 'meet-colossus'],
  ['tatooine', 'double-sunset'],
];
const ACH_SIBLINGS = [
  ['first-rock', 'eight-worlds', 'cousin', 'eden', 'puff', 'tiny', 'ocean-world', 'moon-hunter'],
  ['believer', 'skeptic', 'coin'],
  ['red-fleet', 'jupiter-crew', 'sun-chasers', 'l2', 'interstellar', 'dwarf-king'],
  ['where-people-walked', 'hidden-oceans', 'galilean', 'saturn-seven', 'uranus-five', 'round-moons', 'flight-log', 'edge-of-the-sun'],
];

// id -> { difficulty, category, worlds: [system names], related: [ids], next: [ids] }
const ACH_META = new Map(ACHIEVEMENTS.map(a => [a.id, { difficulty: a.tier, category: a.g, worlds: [], related: [], next: [] }]));
for (const [system, id] of Object.entries(FAMOUS)) ACH_META.get(id).worlds.push(system);
ACH_META.get('tatooine').worlds.push('Kepler-16');   // the first planet found circling two stars
ACH_META.get('moon-hunter').worlds.push(...MOON_HOSTS);   // the two giants with a candidate moon
for (const list of [...ACH_CHAINS, ...ACH_SIBLINGS]) {
  for (const id of list) {
    const m = ACH_META.get(id);
    for (const other of list) if (other !== id && !m.related.includes(other)) m.related.push(other);
  }
}
for (const chain of ACH_CHAINS) {
  chain.forEach((id, i) => {
    const m = ACH_META.get(id), after = chain[i + 1];
    if (after && !m.next.includes(after)) m.next.push(after);
  });
}
