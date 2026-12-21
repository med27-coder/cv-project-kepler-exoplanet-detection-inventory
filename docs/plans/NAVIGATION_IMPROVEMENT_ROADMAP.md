# Navigation improvements: roadmap (20 December 2026)

The fixes proposed by the audit ([NAVIGATION_FINDINGS.md](NAVIGATION_FINDINGS.md)), in order, for the owner to
approve before anything is built. Each sprint is one release; each fix comes with a browser test, and the welcome
screen, tours, achievements and easter eggs keep working as they are.

## Already built: improve, don't rebuild (owner, 20 Dec 2026)

- **UNIVERSE scales** (`56-universe.js`): seven scales, purpose lines, the cosmic address (Navigation 2.0).
- **Captain's Log** (`49g-log.js`): the timeline of finds and milestones.
- **Explorer profile** (`49h-profile.js`): rank, favourite world, motto, statistics, explorer card.
- **Star Gazer research pages** (`48d-models.js`, RESEARCH `49n-journal.js`, PREDICTIONS `48b-predictions.js`).
- **Reduced motion**: every animation honours the system setting.

## Sprint 1: small, safe, player-visible (fix now)

**Released in v1.9.9.9.9.9 (20 Dec 2026)**, checked on the live site against the owner's list. One gap found
there: on a first visit the pixel fonts arrived after the first paint and still moved the page (0.44 on a wide
screen; a return visit, fonts cached, 0.01). Fixed in Sprint 2 by preloading them. Browser tests
`test_phone_shows_what_was_picked`, `test_wide_screen_keeps_its_place_and_skip_links`, `test_planets_found_by_name`.
A planet's name opens its profile without finding the Solar System egg, as a moon's name already did.

| Finding | Change | Risk |
|---|---|---|
| NAV-002 | phones: after a pick, scroll the system into view; a `MAP ↑` button back | Low |
| NAV-004 | search Mercury to Neptune: the Solar System with that planet's profile (Earth stays home, Pluto an egg) | Low |
| NAV-009 | skip links to the map and the system | Low |
| NAV-010 | zoom buttons and the animation menu at least 24 px on phones | Low |
| NAV-014 | the spotlight chips written into index.html by `build_web.py` (no shift at load) | Low |

## Sprint 2: Back, search and the paths between views

**In progress (owner's go-ahead, 20 Dec 2026), on the branch, not released.** Built:

- NAV-001 and NAV-013: `setHash` (`25-system-controls.js`) pushes a history entry for a new place and replaces it
  for the same place (zoom, scale, an open profile); every page's address goes through it. `fromHash` answers Back
  and Forward (`popstate` and `hashchange`, each address handled once); Back from an open profile closes it; Back
  to the first page of a visit is the start screen. NO SIGNAL writes its own address; Back to it does not count
  towards the NO SIGNAL achievement again.
- NAV-006: "Kepler-22 b" (a name ending in a digit, then a planet letter) opens the system with that planet's
  profile; a letter the system lacks opens just the system.
- NAV-008: Captain's Log entries that name a world are links: a call (and NASA's ruling on it) opens its system,
  a found easter egg opens its page. Achievements name no world and stay plain text.
- NAV-007: Star Gazer's page is linked from the map legend, a candidate system and the RESEARCH tab. A link opens
  the page without earning MEET STAR GAZER, whose hint still says to search for it: the achievement is unchanged
  until its redesign is reviewed (owner, 20 Dec). Note: a shared `#star-gazer` address still counts as a search,
  as before.
- NAV-014 (first visits): `index.html` preloads both pixel fonts.

Tests: `test_back_and_forward_stay_on_the_map` (Back, Forward, refresh, start screen, a zoom adds no entry, NO
SIGNAL's address, Kepler-22 b, a missing planet, a broken escape), `test_first_visit_fonts_do_not_shift_the_page`
(every request delayed 0.1 s: 0.47 before, 0.01 after), `test_star_gazer_is_linked_from_its_scores`, and the
Captain's Log test now follows its links.

Not yet: NAV-005 (did you mean for systems), NAV-003 (pop-ups on phones), NAV-012 (UNIVERSE scales in the
address: the address names the system panel, so a scale needs its own parameter; left for a later step).

| Finding | Change | Risk |
|---|---|---|
| NAV-001, NAV-012, NAV-013 | Back and Forward between systems, pages and UNIVERSE scales (`pushState` on a new place, `replaceState` for small updates, `popstate` → `fromHash`); NO SIGNAL clears the old address | Medium: every page's `updateHash` |
| NAV-005 | "did you mean" for catalogue systems (never naming an unfound egg) | Low |
| NAV-006 | a planet's name opens its profile | Low |
| NAV-007 | a link from Star Gazer's scores and the RESEARCH tab to its page (owner decides on MEET STAR GAZER first) | Low |
| NAV-008 | Captain's Log entries that name a world open it | Low |
| NAV-003 | smaller pop-ups on phones, same queue | Low |

## Sprint 3: Sector Explorer prototype (if approved)

Owner's preliminary choices (20 Dec 2026): the 21 camera modules as boundaries; clear numbered sectors with
optional descriptive labels; no sector achievements in the first version; the original map kept as it is; a line
explaining that a sector is a region of Kepler's view, not a group of stars. The interaction design is reviewed
before building.

From [SECTOR_EXPLORER_FEASIBILITY.md](SECTOR_EXPLORER_FEASIBILITY.md): Kepler's 21 camera modules as sectors,
zoom to a sector, a sector panel (systems, confirmed planets, highlights), search lights the sector, Back works.
Needs the owner's three decisions there, and Sprints 1 and 2 first.

## Backlog

| Finding or idea | Note |
|---|---|
| NAV-011 pinch zoom on the map | reuse the system view's code; medium risk to tap and drag |
| NAV-015 Galleria speed on slow phones | build the open tab only; measure first |
| NAV-016 reduced motion followed live | listen for the setting's change |
| Planets that turn again (owner, 20 Dec) | the photo art shows one face; turning needs a whole-surface map per planet (as Earth has from the Blue Marble). Kept in [SOLAR_SYSTEM_RENAISSANCE.md](SOLAR_SYSTEM_RENAISSANCE.md) |

## Out of scope (owner, 20 Dec)

Cloud infrastructure, architecture rewrites, any change to Star Gazer V3's validated model.
