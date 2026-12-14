# Plan: achievements v2: chapters, real constellations, new easter eggs and sky events

**Status: plan only (local branch `plan/constellations`); section 7, the achievement sky, decided 29 November 2026.** Builds on CONSTELLATIONS.md (the data) and replaces
its pairing table: the achievement list is reorganised first, then every chapter gets a real constellation with
exactly as many stars as it has achievements. Concept art: `pixel-art/concepts/` (`scripts/starmap/draft_concepts.py`);
references: `pixel-art/references/concepts/`.

![concepts](../../pixel-art/archive/concepts/draft_aliens_2_until-2026-10-18_3c514a8.gif)

## 1. New easter eggs

### A. Our planets up close
Searching **mercury, venus, mars, jupiter, saturn, uranus, neptune, pluto** or **moon** opens that world on its own:
the big pixel planet turning (the art already exists, `pixel-art/solar-system/`), its moons orbiting, the real
NASA photo beside it (already in `web/gallery/`), and a few facts (size, day, year, moons, a "did you know").
Each is a Galleria card (10 more eggs: 34 in all). Needs: a pixel Moon (grey, craters), a "planet card" scene.

### B. Project Hail Mary (Andy Weir's 2021 novel and its 2026 film)
Spoiler-marked, original pixel art only (no film images), real astronomy underneath:
| Search | What opens | Real facts shown |
|---|---|---|
| `tau ceti`, `hail mary`, `project hail mary`, `astrophage` | **HAIL MARY** card: Tau Ceti, a ship, and a five-legged friend talking in chords (concept: `draft_hail_mary.gif`) | Tau Ceti: a Sun-like star 11.9 light-years away in Cetus; candidate planets found by radial velocity (2017), not confirmed. The book's idea fits this map: Astrophage makes stars *dim*, and dimming stars is exactly what Kepler measured |
| `erid`, `40 eridani`, `rocky`, `eridian`, `fist my bump` (**secret**) | **ERID** card | 40 Eridani: a triple star 16.3 light-years away (an orange dwarf, a white dwarf and a red dwarf); a planet claimed in 2018 was later put down to the star's activity. (It's also where Star Trek put Vulcan.) |
Neither star is in Kepler's field, so the cards show where they are on the sky instead (Cetus, Eridanus),
using the star positions from the constellation data.

### C. "What the alien doing" (secret)
Two green aliens in a flying saucer: one driving, one throwing a ✌, the saucer bobbing, rim lights chasing,
a tractor beam flickering (concept, archived: `pixel-art/archive/concepts/draft_aliens_2_until-2026-10-18_3c514a8.gif`). Found by searching **aliens, ufo, flying saucer,
little green men, what the alien doing**, or by clicking the saucer when it (rarely) zooms across the map.

### D. Sky events: comets, asteroids, the odd UFO
Every few minutes something crosses the map: a **comet** (ion tail and dust tail, `draft_comet_v3.gif`; built in v1.1.0) or a
tumbling **asteroid** (`draft_asteroid_v2.gif`). Very rarely, after you've been around a while, the **saucer**.
Click one while it's on screen to catch it. Light on power: drawn with the map (~8 fps), never while the
page is idle or hidden, off with reduced motion, rarer in battery-saver mode.

## 2. New achievements (35), all with data or features we already have

| Chapter | New | How | Data / feasibility |
|---|---|---|---|
| Launch | TAKE THE TOUR / SHUTTERBUG | Finish the first-visit tour / download your star card | events exist |
| Worlds | WATER WORLD? / TWIN HABITATS / ELDER SYSTEM | Visit Kepler-22 / Kepler-62 / Kepler-444 | on the map |
| Record breakers | SPEED DEMON / DEEP FREEZE / FURNACE / HEAVYWEIGHT / GIANT STAR / TINY STAR / FAR SHORE / NEXT DOOR | Visit the system with the shortest year / coldest planet / hottest planet / most massive planet / biggest star / smallest star / most distant / nearest | export works out these records from the KOI and NASA tables |
| Home | NEIGHBOUR / MOONWALKER / RINGMASTER / KING OF PLANETS / PLANETARY TOUR | Look up any planet / the Moon / Saturn / Jupiter / all nine worlds | new planet cards |
| Fleet | HALFWAY THERE / HOME SYSTEM / EGG HUNTER | 12 easter eggs / the Solar System, Pluto, the ISS and Kepler / 6 eggs | existing eggs |
| Beyond | HAIL MARY | Search Tau Ceti | new card |
| Rituals | TEN MYSTERIES / MONTH OF MYSTERIES / REGULAR / DEVOTED / PERSEIDS / GEMINIDS / FULL MOON / SOLSTICE / EQUINOX | 10 daily mysteries / 30-day streak / visit on 7 / 30 different days / visit 11-13 Aug / 13-14 Dec / on a full moon (worked out from the Moon's 29.53-day cycle) / on a solstice / an equinox | dates only |
| Sky watch | COMET CATCHER / ROCK HOUND / TAIL CHASER / UFO SPOTTER | Click a passing comet / asteroid / 5 comets / the saucer | new sky events |
| Secrets | FIST MY BUMP / WHAT THE ALIEN DOING / RETRO | Find Erid / the aliens / the Konami code (↑↑↓↓←→←→BA) turns the map into a green CRT | new cards |

57 today + 35 = **92**. Existing achievements keep their ids (nobody loses anything); some move chapter.

## 3. Chapters: a better order, a journey (each one a real constellation)

The Achievements tab reads like Kepler's own story, from first look to the whole sky:

| # | Chapter | Achievements | Constellation (stars) | Why |
|---|---|---|---|---|
| 1 | LAUNCH | 7: first light, dice, shared link, next planets, first easter egg, tour, star card | **Ursa Minor** (7) | Polaris, the first star to find |
| 2 | THE FIELD | 7: depth, CCDs, eagle eye, cartographer, highlighter, sky photo, eco mode | **The Big Dipper** (7, in Ursa Major) | its pointers find Polaris: the map's tools |
| 3 | WORLDS | 9: the six famous worlds + Kepler-22, -62, -444 | **Cygnus** (9) | Kepler's own field |
| 4 | SCIENCE | 7: goldilocks, double stars, lava world, ancient light, flares, transit, true scale | **Corona Borealis** (7) | T CrB, the nova everyone is waiting for |
| 5 | RECORD BREAKERS | 8 new records | **Aquila** (8) | Altair spins once every 9 hours |
| 6 | HOME | 5 planet lookups | **Cassiopeia** (5) | the queen above home |
| 7 | FLEET | 12: spacecraft eggs and collections | **Gemini** (12) | NASA's Gemini program |
| 8 | BEYOND | 3: Tatooine, double sunset, Hail Mary | **Triangulum** (3) | three distant suns |
| 9 | ORACLE | 9: Star Gazer's guesses + predictions | **Leo** (9) | it takes courage to call it |
| 10 | RITUALS | 11: daily mysteries, return visits, sky events | **Canis Major** (11) | Sirius's rising set Egypt's calendar |
| 11 | SKY WATCH | 4: catching comets, asteroids, the UFO | **Sagitta** (4) | the Arrow: things streaking by |
| 12 | SECRETS | 9: the six secrets + Erid, aliens, retro | **Monoceros** (9) | the Unicorn: it's hard to find |
| 13 | LEGEND | TRUE STAR GAZER | **the whole sky** | every completed figure on one chart |

All 13 figures come from the d3-celestial data (star counts checked). In each figure the **brightest star is
the chapter's hardest achievement**, lines light between earned stars, and a finished chapter glows with its
name. Hovering a star names it ("Polaris (α UMi) · FIRST LIGHT").

## 4. Rewards: different actions, different prizes

| Earned | Reward |
|---|---|
| Each achievement | its trophy (by difficulty), a star in its constellation, progress toward your star's next stage |
| Each chapter | its badge, and an unlock: LAUNCH a header title (CADET); THE FIELD an **infrared** map palette; WORLDS extra planet facts on hover; SCIENCE true star colours mode; FLEET Kepler flies across the map now and then; HOME an orrery view of the Solar System; ORACLE a gold hologram skin; RITUALS a streak flame on the daily card; SKY WATCH more frequent comets; SECRETS the retro CRT palette; LEGEND "Gaze mode" |
| Rank stages | titles under the emblem: CADET → OBSERVER → NAVIGATOR → ASTRONOMER → ASTROPHYSICIST → STAR GAZER |
| Every action | a small "+1 STAR SEEN" counter for TRUE STAR GAZER, so every click moves something |

Unlocks are switches in Settings (any combination), so nothing is forced on anyone.

## 5. Build order

1. Chapters + real constellations (`make_constellations.py` -> `web/data/constellations.js`), regrouping the 57.
2. Planet cards and the Moon (HOME), record breakers (export), the Fleet/World additions.
3. Hail Mary, Erid and the aliens (cards and art), sky events (comets, asteroids, rare UFO).
4. Rituals (dates, moon phase), rewards and unlocks, titles.
5. Docs, tests (each figure has exactly its chapter's number of stars; ids never change), concept art -> site art.

## 6. Decisions for you

**Answered 18 October 2026:**
1. Keep the 13 chapters and their constellations.
2. Keep all 35 new achievements.
3. Hail Mary: **no spoiler warning** (those who know the book and film will find it); the Erid egg stays secret.
4. Sky events: as answered in SKY_EVENTS_DRAFTS.md.
5. Rewards, in order of priority: **titles, the orrery, Kepler fly-bys, colour palettes**.

The questions as first asked:


1. The 13 chapters and their constellations: keep, or swap any?
2. The 35 new achievements: all, or trim some (e.g. the sky-event dates)?
3. Hail Mary: spoiler warning on, and is the Erid egg secret (as planned)?
4. Sky events: how often? (Plan: a comet or asteroid every 3 to 6 minutes of active use; the UFO about once an hour.)
5. Rewards: which unlocks matter most to you (palettes, titles, orrery, Kepler fly-bys)?

## 7. The achievement sky: real chapters, original legends (decided 29 November 2026)

The user weighed the October plan (13 chapters as real constellations) against new notes (Kepler's own families
and a grand figure) and chose **both, layered**:

1. **Chapters stay real constellations** (sections 3 and 6). Every achievement is a star in its chapter's real
   figure, dim until earned; lines join earned stars; a finished chapter glows. The player's sky is the real sky,
   built one find at a time (it teaches where Cygnus, Lyra and Leo are).
2. **Legends are original figures drawn across the same sky**, the way real asterisms are (the Summer Triangle
   takes stars from three constellations). Each legend joins chosen stars from several chapters and appears once
   enough of them are lit:
   - **Star Gazer**, the guide, drawn from the user's concept art for its body (a figure at a telescope);
   - **Colossus**, the skeptic, from its concept art, mostly from the prediction chapter's stars;
   - **The Explorer**, the final legend: a person beneath the stars, looking up. It completes with TRUE STAR GAZER
     (open every system), whose id and title stay: the player is the star gazer. Star Gazer helps, Colossus
     questions, NASA confirms; the explorer makes the journey.
3. **Badges:** each keeps its unique art, inside one shared hexagon frame (a hexagon still reads at 16 pixels;
   an octagon looks round). Difficulty stays on the trophy (bronze, silver, gold, the galaxy cup), so the frame
   does not repeat it. Before any badge art is redrawn, the current one goes to `pixel-art/archive/`.

**What counts as an achievement:** something the player chose to do (discover, observe, predict, learn), that the
saved progress can verify, secret only when curiosity can find it, never a grind or a purchase. Ids never change;
new ones are added to `SHIPPED_IDS` and the account catalogue (`scripts/accounts/build_catalog.py`).

**Where it shows:** the Achievements tab becomes the sky (chapters, then legends as they appear), with the current
list a click away; the profile gets "My night sky", a small copy of it.

**Open for the user before building:** the legend figures' star choices and outlines (drafts in
`pixel-art/concepts/` from the concept art), how many lit stars reveal each legend, and whether the remaining
career ideas from the notes (an Archivist chapter for knowledge achievements, Colossus's prediction achievements
such as DEBATE CLUB) join the 35 new achievements.

**The final achievement (decided 29 November 2026).** It keeps its id `star-gazer` and its title **TRUE STAR GAZER**
(every one of the map's systems opened: 3,631 today); "The field is known: every system in Kepler's field has
entered your log" becomes the line of its ending screen. It becomes **visible from day 1** as the mountain to
climb ("0 / 3,631 systems"), with the riddle lines kept as flavour (this replaces the step reveal in
`docs/star-map/STAR_GAZER_MISSION.md` section 1). The requirement stays simple: every system seen, nothing else.
The ending: the last system recorded, the map going dark but for that star, then a slow zoom out through the
scales the player has learned (Kepler's field, the neighbourhood, the Milky Way, the Local Group, Laniakea, the
observable universe), the earned stars connecting, and the Explorer legend appearing for the first time; then the
reward screen and the existing rewards (the black-hole emblem, the certificate). To build: the `secret` flag comes
off, and the profile, the suggested-next rule and the no-spoiler tests change with it.

## 8. TRUE STAR GAZER: the ending sequence and its checklist (the user's storyboard, 29 November 2026)

A long-term project: most achievement systems end with a badge; this one ends with a moment of perspective.
The unlock line is now "Only those who look upon every star discover the field was only the beginning." (v1.9.9.2.3).

| Scene | What the player sees |
|---|---|
| 1. The last system | `3630 / 3631`; the last unseen system opens; a soft sound; `3631 / 3631` |
| 2. Silence | the interface fades (buttons, pop-ups); only the stars; "FINAL SYSTEM RECORDED" |
| 3. The field | Kepler's field, where the journey began: "THE FIELD"; a pause |
| 4. Perspective | a slow pull back through the scales, each lingering: the field, DEPTH, the neighbourhood, the Milky Way, the Local Group, Laniakea, the observable universe |
| 5. The quote | "Only those who look upon every star…"; several seconds; then "…discover the field was only the beginning." |
| 6. Constellations | the earned achievement stars brighten (unearned stay dim) and each chapter's lines draw themselves: the 13 real-constellation chapters (section 3), not six career families (section 7) |
| 7. The Explorer | still pulling back, the chapters become parts of one figure: the Explorer, a lone person beneath the stars, looking up |
| 8. Unlock | the TRUE STAR GAZER card: its line, "The final mission is complete.", `3631 / 3631 systems visited`, and the existing rewards (the black-hole emblem, the certificate) |
| 9. Return | the map comes back, with a new **MY NIGHT SKY** view to revisit the sky and the Explorer at any time |

**Checklist** (the total is read from the map, `gazeTotal()`, never fixed at 3,631; it grows with NASA's data):
- Phase 0, requirements: visible from day one; progress from systems seen; on the profile and in MY NIGHT SKY.
- Phase 1, detection: the last unseen system completes it; it never triggers twice (the saved achievement date
  is the completion flag); a Captain's Log entry.
- Phase 2, the sequence: input paused (Escape skips, for accessibility), the interface faded, the completion panel.
- Phase 3, the scale journey: the existing scale drawings, in order (`56-universe.js`), DEPTH included.
- Phase 4, the quote: the opening, a pause, the final line, a reveal effect.
- Phase 5, the sky: earned stars lit, chapter lines, the Explorer revealed, the unlock card.
- Phase 6, permanent: the log entry, the profile badge, MY NIGHT SKY, saved.
- Reduced motion: the same scenes as a short series of still frames. A player who already holds it can replay
  the ending from MY NIGHT SKY.

**Legend mythology (the user's notes):** **Star Gazer** is a legend, not an AI on the sky: standing, telescope
raised skyward, a star chart at its side, bright blue stars; it stands for curiosity, discovery and wonder (first
draft kept locally, `pixel-art/concepts/local/`, not committed). **Colossus** is no villain or rival but an
ancient observer: a massive seated figure looking across the sky, a planet in one hand, larger stars; it
stands for analysis, patience, scale and understanding. **The Explorer** stays the final figure.

## 9. How many, and which kinds (29 November 2026, the user's notes; for review)

**Kinds:** milestones (expected progression: FIRST LIGHT ... TRUE STAR GAZER), discoveries (tied to real worlds:
EARTH'S COUSIN), behaviours (how someone explores: NIGHT SHIFT, WEEK OF WONDERS), legends (rare, unexpected, tied
to mysteries and easter eggs). Suggested balance: about 40% exploration, 20% science, 15% observation, 15%
secrets, 10% knowledge.

**How many:** 81 today (11 secret); the October list (section 2) adds 35, 4 already built, so about 112 when done.
**120 is the limit for the game as it stands, not forever:** each chapter is a real constellation whose star
count equals its achievements, and 13 chapters of 7 to 12 stars keep the sky readable. A new part of the game
(Star Gazer Lab, the Archivist and knowledge) brings its own chapter of 10 to 15 and raises the limit on purpose;
new ideas compete for a place in a chapter instead of piling up.

**Candidates from the notes**, to choose from when a chapter has room (ids new; existing ids, titles and
conditions never change, so names that clash with shipped ones are renamed here):
- Exploration ladder: 100 / 500 / 1,000 / 2,000 systems (STAR HOPPER is 10 and GALACTIC CENSUS 50 today;
  CARTOGRAPHER is already 25 arrow-key hops, so the 500 step needs another name).
- Science: RIGHT ONCE (exists as PROPHET), THE LONG WATCH (exists as PATIENCE OF A STAR), 25 / 100 calls,
  COLOSSUS WAS RIGHT, FRIENDLY RIVALRY (open a debated candidate), INDEPENDENT THINKER (right against both models).
- Observation: GOOD MORNING, KEPLER; STARRY ROUTINE (30 days in a row, like the October MONTH OF MYSTERIES);
  YEAR OF WONDERS; THE QUIET HOURS.
- Atlas: COSMIC ADDRESS and one per scale (COSMIC ZOOM already covers every scale: at most one new one).
- Knowledge (the Archivist chapter, once world knowledge is on the map): SCIENCE HISTORIAN, ARCHIVE KEEPER,
  KNOWLEDGE SEEKER, FOLLOW THE EVIDENCE, CHRONICLER.
- Quirky: JUST ONE MORE SYSTEM, I SHOULD GO TO BED, RABBIT HOLE, WAIT, WHAT WAS I LOOKING FOR? Not ARE YOU STILL
  HERE? or LOST IN SPACE as written: rewarding hours of open tab rewards idling, not exploring (section 7's rule).
- The legendary chain: TRUE STAR GAZER's riddle gains steps ("The field grows smaller.", "Few stars remain unseen.")
  between the opening and the final line.

**Waves and visibility (the user's notes, 29 November 2026).** Design the whole sky up to the limit, release it
in waves, so it reveals itself like a night sky rather than a sheet of empty boxes. Three levels of visibility:
visible (most; they guide exploration), hidden (shown as `???` once their chapter has begun, with a hint that gives
atmosphere, never the solution: "Not every message reaches its destination."), and legendary (no hint, no sign
they exist). TRUE STAR GAZER stays visible from day 1 (section 7), the one exception the notes' list overlooks.
Where the notes regroup achievements into six career constellations, rename the final one or change a shipped
condition (STAR HOPPER is 10 systems), the decisions of sections 7 and 9 stand.

## 10. Build the sky first, fill it in batches (the user's notes, 29 November 2026)

Not 120 achievements written now: the game keeps adding systems (Star Gazer Lab, the Researcher Journal,
Universe Enrichment), each bringing its own achievements, so a fixed list would be rewritten. Build the
architecture first; then add achievements in batches, as waves (section 9).

**Order:** 1. the metadata (extends `ACH_META`, `web/src/48e-achievement-meta.js`); 2. the chapter-to-constellation
mapping (`make_constellations.py`, section 5); 3. the Night Sky screen and star rendering (earned, dim, hinted,
legendary); 4. the star detail panel; 5. the CSV export; 6. the sky as a PNG; 7. the timeline export; 8. the legends.

**The metadata, per achievement** (the shipped ids, lowercase with hyphens, never renamed): id, title, chapter
(constellation), tier (today's trophy tiers: common, rare, epic, secret, legend), visibility (visible, hidden with
a hint, legendary), the unlock rule as data where it is a count (systems seen, calls made, calls right, days
visited, eggs found), its progress, hint (atmosphere, never the solution), flavour text, related achievements and
worlds (KF-013 has these).

**The screens** (mobile first; touch, keyboard and mouse; nothing by hover alone; 48-pixel targets; reduced
motion turns the twinkle and the line drawing into still states; every star a button whose name a screen reader
reads, earned or locked with its hint):
- MY NIGHT SKY: the sky, the count of stars lit, a bar per chapter, the suggested next star;
- CONSTELLATIONS: chapter by chapter, its stars (earned, locked, hinted);
- MUSEUM: the list players expect (newest, rarest, hidden, recently earned); today's collection tab;
- LEGENDS: Star Gazer, Colossus, the Explorer, the secret chains.
- The star detail: a side panel on desktop, a bottom sheet on a phone. Earned: chapter, tier, date, flavour, the
  rule, related stars. Locked: the hint and the progress ("372 / 500 systems"), the next reward.

**Exports** (all made in the browser; nothing leaves it): the achievements as CSV (id, title, chapter, tier,
status, date; an advanced version adds progress, required, hint and flavour), headed by the profile's rank,
completion, favourite world and motto (the saves hold no name); the sky as a PNG poster (stars, lines, rank,
completion, favourite world, motto), like the explorer card; a timeline CSV (date, event) from the same dated
progress the Captain's Log reads. The Explorer Archive already exports the whole save.

## 11. The Legends sky (LS-001 to LS-005, built 29 November 2026 for 1.9.9.2.5; for the user's review)

The user chose the Legends sky next ("two skies": the sky we inherited, the sky we created). NIGHT SKY now has two
views: **REAL SKY** (the chapters in their real constellations, as in 1.9.9.2.4) and **LEGENDS** (`web/src/49k-legends.js`).

| Id | What | State |
|---|---|---|
| LS-001 | The legend registry: three figures, each star an achievement from several chapters, never a secret one, each achievement in one legend at most | built, tested |
| LS-002 | The REAL SKY / LEGENDS switch | built, tested |
| LS-003 | The legends view: each star a button opening the same details (which now say which legend it belongs to); a legend's lines appear once 3 of its stars are lit; the Explorer's name and lines only with TRUE STAR GAZER | built, tested |
| LS-004 | TRUE STAR GAZER visible from day 1 (`secret` off; the card shows `0 / 3,631`; its star shows progress; never the "suggested next") | built, tested |
| LS-005 | The CSV gains a `legend` column (the final legend keeps its name until it appears); docs | built |

First drafts, chosen by Claude for the user to change (these were open in section 7):
- **Star Gazer** (12 stars, blue): standing, telescope raised to the upper right, a star chart at its side. Head
  MEET STAR GAZER, telescope tip COSMIC ZOOM, eyepiece SKY PHOTOGRAPHER, chart CARTOGRAPHER, feet FIRST LIGHT and
  STAR HOPPER, and others from EXPLORER, SCIENCE, FAMOUS WORLDS and MAP AND TOOLS.
- **Colossus** (12 stars, amber, drawn larger): the hunter of giants (redrawn, see 11.1). Mostly
  the PREDICTIONS chapter (FIRST CALL, PROPHET, ORACLE, CASSANDRA, CONTRARIAN, PATIENCE OF A STAR) with THE
  EXPERIMENT as its head, SKEPTIC, COIN FLIP, DOUBLE TROUBLE, LAVA WORLD, MIND THE GAP.
- **The Explorer** (11 stars, gold): a person on the ground, pointing up at one bright star, TRUE STAR GAZER. Its
  stars are everyday achievements (DAILY SKY, WARDROBE, TWO SUNS, SKY WATCH, EASTER EGGS): the journey itself.
- Reveal: 3 lit stars (`LEGEND_REVEAL`). Since 14 December 2026 each revealed legend also has its figure, as in the
  concept art (`pixel-art/concepts/local/draft_star_gazer_legend.png`): a dark body in its own colour behind the
  lines, built from its own stars so it moves with them (`LEGEND_BODY` and `drawLegendBody` in
  `web/src/49k-legends.js`: limbs, head, Star Gazer's telescope and chart, Colossus's chest and the giant worlds).
  The full ending sequence (section 8) is still to build.

### 11.1 Colossus's pose (the user's choice, 30 November 2026)

The user sees Colossus as the brute of the two: he hunts the biggest planets, while Star Gazer seeks every planet
across the observable universe and studies the stars themselves. The first-draft seated pose read poorly.

**Chosen: the Hunter's Reach.** Leaning forward, striding, one arm stretched out to grab a giant planet, the other
hand holding one already caught. Wider than Star Gazer (broad shoulders, two stars per leg); his biggest stars
(Scale, Prophet) become the planets. Redrawn 30 November 2026 with the same 12 stars (the reaching hand is not joined to the giant world: the gap is the reach); for review before release.

**Kept for later** (other legends, art, or Colossus's other moods):
1. The Titan Lifting a World: feet wide, both arms overhead holding a giant planet.
2. The Weigher of Worlds: standing broad, a planet in each fist held out as if weighing them (judging predictions).
3. The Seated Giant: on a throne with a clear back, knees bent, a planet resting on one knee; calm power.

**Next idea (the user, 30 November 2026):** the two giant worlds Colossus holds (Scale and Prophet) become small
constellations of their own as achievements are added. Until their achievements exist they stay rough drafts
(planned shapes, not shown to players); a draft is filled and shown only once its achievements are saved.

**The count on 30 November 2026:** REAL SKY has 81 achievements: 80 across the 12 chapters' 109 stars (29 spare
stars still dim, waiting for later waves) and TRUE STAR GAZER for the whole sky. LEGENDS reuse 35 of them
(Star Gazer 12, Colossus 12, the Explorer 11), complete today; new legend figures need new achievements.

**To build (the user, 30 November 2026): the North Star first.** Whatever a player's first achievement is, the first
star to appear in their sky is Polaris (Ursa Minor, the EXPLORER chapter): the star explorers steer by. Today the
page gives a chapter's brightest stars to its hardest achievements, so Polaris waits for a hard EXPLORER achievement;
decided 1 December 2026 (option B of four): FIRST LIGHT holds Polaris, which keeps one star per achievement and is nearly always the first earned; built in 1.9.9.2.6.
Polaris's dialog also teaches how to find it for real: "Find it in the real sky by following the Big Dipper's pointer
stars, Dubhe and Merak." (Polaris ends the Little Dipper's handle, Ursa Minor; the Big Dipper is in Ursa Major, the
MAP AND TOOLS chapter, so the line joins the two chapters.)
