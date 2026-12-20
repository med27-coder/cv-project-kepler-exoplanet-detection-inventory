# Sector Explorer: feasibility (20 December 2026)

The proposal (owner's roadmap, December 2026): keep the Kepler field map as it is, and add selectable sectors
between the whole field and a single system: overview → sector → system → planet. This note answers whether it
fits, from the map's own data and the audit's findings ([NAVIGATION_FINDINGS.md](NAVIGATION_FINDINGS.md)). Nothing
is built.

## The name is free again, but has a history

`UNIVERSE_SECTORS.md` called the UNIVERSE screens "sectors" until Navigation 2.0 (29 Nov) renamed them **scales**
(the page says `SCALE n / 7`). Its unbuilt "12 sky sectors" of the whole sky (the ALL-SKY SURVEY idea) would be a
second meaning. Recommendation: the new sectors live inside Kepler's field only, and the sky-wide idea keeps its own
name if it is ever built.

## Where the boundaries come from: Kepler's own camera

Kepler's camera was 21 modules of two CCDs each. Their outlines are already in the map's data (`data/ccd.js`,
`make_ccd_footprint.py` with K2fov) and drawn on the map (the CCDS button). Counted from `systems.js` (point in
polygon on RA and Dec):

| | Systems |
|---|---|
| Inside one of the 21 modules | 3,607 of 3,631 |
| Outside every module (the field's edges and gaps) | 24 |
| Per module: fewest, median, most | 98, 173, 235 |

So the modules make balanced sectors of about 100 to 240 systems: small enough to read on a phone at zoom 4,
large enough to hold several highlights each.

**The honesty rule (the owner's: sectors organise the map, they do not group stars).** Kepler turned a quarter turn
every three months to keep its solar panels on the Sun, so each star fell on four different modules over the
mission; the drawn footprint is one season's. A sector is therefore a region of the map named after the module
drawn there, not a group of stars, and the page says so in one line ("Kepler's camera turned every season: a
sector is a region of this map, not a cluster of stars"). Alternatives considered:

| Boundaries | For | Against |
|---|---|---|
| **The 21 module outlines** (recommended) | real, already drawn, explains why the stars sit in squares, balanced counts | one season's orientation (say so); 24 systems in no sector (an "EDGE" group) |
| A plain grid (A1 to D4) | simple, covers everything | arbitrary, tells nothing about Kepler |
| Constellations (Cygnus, Lyra) | familiar names | two or three very uneven regions |

## How it fits what exists

- **Overview:** the map at 1x, unchanged. Sectors show only as the module outlines and numbers when the player
  asks (the CCDS button already toggles the outlines).
- **Sector:** a click on a module's number (or a SECTORS list, for the keyboard and screen readers) zooms the
  existing map to that module (the map has 1x, 2x, 4x and 8x; a module fits at 4x) and shows a short panel:
  the module's number, how many systems, how many confirmed planets, and its highlights (habitable zone,
  Earth-sized, giants, two suns: the chips' existing rules, counted inside the sector).
- **System and planet:** unchanged.
- **Back to the overview:** the zoom-out button and a `WHOLE FIELD` button; Back in the browser once NAV-001 is
  fixed (`#sector-7`).
- **Search:** a found system zooms to its sector and lights it; the system's panel says "Sector 7".
- **UNIVERSE:** no change. Scale 1 is the field; sectors are inside it.
- **Rendering cost:** none new. It reuses the map's zoom, the drawn outlines and the highlight counts; the only
  new data is a sector number per system (computed in `export_starmap.py`, or at load from `ccd.js`).

## Does it improve discovery?

What the audit shows: picking a star is already easy (about 70% of blind clicks open a system), so sectors are not
needed to make the map usable. The gains are elsewhere:

- **Phones:** at 1x the field is 330 px wide for 3,631 stars; a sector at 4x makes each star a tappable target.
- **Orientation:** "you are in sector 7 of 21" gives the map a scale between the whole field and one star.
- **Collecting:** sectors are natural goals for the game ("open every system in sector 7"), without new ids until
  the owner asks for achievements.

## Risks

- The map's pixel-exact browser tests (they click fixed pixels) must keep working: sectors are off until asked
  for, and the 1x overview does not change.
- NAV-001 (Back) and NAV-002 (phone scroll) should be fixed first; sectors add one more level that would suffer
  from both.
- Words: "sector" must not suggest physical grouping (the honesty line above).

## Recommendation

Feasible, low rendering cost, and grounded in Kepler's real camera. Build it after the Sprint 1 and Sprint 2 fixes
in [NAVIGATION_IMPROVEMENT_ROADMAP.md](NAVIGATION_IMPROVEMENT_ROADMAP.md), as a prototype behind the CCDS outlines:
one sector panel, zoom to a module, search lights the sector, Back works. Decisions for the owner:

1. Boundaries: the 21 modules (recommended), a grid, or constellations.
2. Names: NASA's module numbers (2 to 24, skipping the four corners; `ccd.js` stores the outlines without them, so
   the export would take them from K2fov) or names given by the map.
3. Achievements for sectors: none in the prototype, or new ids later.
