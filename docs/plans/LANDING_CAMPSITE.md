# The campsite landing: becoming the observer (plan, 1 December 2026)

The user's direction for the production landing page. The landing behind `?landing` (CF-003, `49f-landing.js`) works
for testing, but production Kepler must not feel like a login-driven web app: it stays exploration-first.

## Intent

Kepler has mostly lived in space. The campsite gives the observatory a home on Earth and ties together what is
already built:

```
Camp site -> Observer -> Telescope -> Star Gazer -> Night Sky -> Kepler field
```

The player should feel they are becoming the observer: **explorer -> telescope -> sky -> Kepler**, never
**website -> login -> dashboard**.

## Rules

- The primary action is START EXPLORING (guest, local save). SIGN IN and CREATE ACCOUNT stay available but small.
- A returning local player who presses START EXPLORING lands straight back in their own progress.
- Cloud accounts are an enhancement, never a requirement (CLOUD_FOUNDATIONS rule 1).
- Pixel art in the game's own style; the forest matches the forest background already used in the game. Original
  art only; references follow the usual rules (ESA linked, no film stills); replaced art archived first.
- The strict security policy holds (no inline scripts or styles); reduced motion gets a still scene and a cut.

## The scene

A forest clearing at night, at ground level: a small camp, a campfire, a lawn chair beside a telescope pointing at
the sky, the explorer taking notes, a van parked nearby with its interior lights on. Ambient life: the fire flickers,
light moves in the trees, a star twinkles now and then.

## The transition (on START EXPLORING)

1. The camera tilts slowly upward; the camp stays in view for a moment.
2. The sky takes over the frame.
3. It blends into the existing Kepler starfield, and the game begins.

## Layers (each tested before the next; player-visible first)

| Id | What | Done when |
|---|---|---|
| LC-001 | Concept art: the campsite as a pixel-art draft (`pixel-art/concepts/`), reviewed by the user | the user approves the scene (**approved 1 December 2026**: `draft_campsite.png`, `.gif`, `draft_campsite_tiltup.gif`, from `scripts/starmap/draft_campsite.py`) |
| LC-002 | The still scene as the landing's first screen, START EXPLORING first; SIGN IN / CREATE ACCOUNT small at the top right | browser test; reduced-motion test (**built 1 December 2026**: `49l-campsite.js` draws the approved scene; `test_landing_preview`, `test_landing_camp_reduced_motion`) |
| LC-003 | Ambient animation (fire, trees, twinkle) through the one animation loop (`60-loop.js`), stopping when idle or hidden | no extra loop; performance check (**built 1 December 2026**: `drawLandingCamp` in the one loop; cached layers, about 3 ms a frame at ~9 fps; `test_landing_camp_animates`, reduced motion stays still) |
| LC-004 | The tilt-up transition into the starfield; returning players resume their own progress | browser test of both paths (**built 1 December 2026**: `startCampTilt` in `49l-campsite.js`; `test_landing_camp_animates`, `test_landing_preview` returning explorer; reduced motion cuts) |
| LC-005 | Production switch: the campsite replaces `?landing` as the first visit's screen, with the first-visit tour after it | user review, then a release (**built 3 December 2026** on `campsite-landing`, from main: `isFirstVisit` in `49f-landing.js`; `test_landing_first_visit`) |

Decided by the user (1 December 2026): the explorer is a fixed figure (red beanie, blue jacket), not the profile's
outfit; the van stays as drawn (the retro camper); the scene is always night (no time of day, no seasons).

## The first draft (LC-001, 1 December 2026)

- Drawn at the page background's size (320 x 180) and palette, so the camp sits in the same night as the game.
- Left to right: two tall pines, the tent, the fire (its light flickers and wanders over the grass and the trees),
  the explorer in a lawn chair writing by a red head torch (astronomers use red light to keep their night vision),
  the telescope on its tripod pointing at Deneb (the bright blue star by the Kepler field), the van with its side
  door open and lit, a pine. A faint Milky Way crosses the sky.
- The tilt-up: the camp holds a moment, the camera tilts up, the sky dissolves into the game's starfield (dithered,
  so it stays pixel art), and the Kepler field's 21 squares draw in around the centre.
- The explorer stays this fixed figure (the user's decision).

## LC-002, built (1 December 2026)

- `web/src/49l-campsite.js` draws the approved scene into a 320 x 180 canvas (a port of `draft_campsite.py`), once,
  when the landing opens; `drawCampsite(canvas, t)` takes a time for LC-003.
- The landing's first screen is the camp, full screen; the title and START EXPLORING sit in its sky. SIGN IN and
  CREATE ACCOUNT are small at the top right; the GUEST and JOIN THE EXPLORER REGISTRY buttons are gone (START
  EXPLORING is the guest path). The rest of the landing follows below the camp.
- Tall phones show the middle of the camp (fire, explorer, telescope) at the foot of the screen, its top edge faded
  into the sky.
- Still behind `?landing`; nothing changes for players until LC-005.

## LC-003, built (1 December 2026)

- `drawLandingCamp()` runs from the one animation loop (`60-loop.js`) while the landing is open: the fire flickers,
  its light moves on the ground and the trees, sparks rise, the stars twinkle, Deneb pulses. One loop lasts 2.64 s,
  the approved concept GIF's.
- It follows the Animation menu (off draws one still frame), stops with the loop when the page is idle or hidden,
  and stays a still picture with reduced motion.
- Performance: the sky, the land (with the van's steady door light) and the camp are built once as layers; each
  frame adds only what moves, and the firelight touches only the pixels it can reach. About 3 ms a frame (it was
  19 ms drawn whole), at about 9 frames a second.

## LC-004, built (1 December 2026)

- START EXPLORING: the words fade (0.35 s), the camera tilts up from the camp into the sky above it (1.8 s, slow at
  both ends; the camp keeps living as it slides away, the Milky Way goes on above it), then the landing fades out
  (0.6 s) onto the game's own starfield, the map and the Kepler field.
- Played by the one animation loop at its full rate; with reduced motion or the animation off it is a plain cut.
- A returning explorer lands back in their own progress (it is this browser's save), with the search box focused.

## LC-005, built (3 December 2026)

- Built on `campsite-landing`, a branch from main (cloud-prototype never merges into main): LC-001 to LC-004 were
  brought over, and on main SIGN IN / CREATE ACCOUNT say accounts are not open yet (main has no account dialog).
  The old preview forms (which sent nothing) are gone.
- The camp opens by itself for a new visitor: tour not taken, no achievement, no system opened. A shared link
  (`#system` or any `?switch`) goes straight where it points; a returning explorer goes straight to the map;
  `?landing` opens the camp any time. Never under automated testing (`navigator.webdriver`), like the tour.
- Leaving the camp on that first visit (START EXPLORING, or Escape) starts the quick tour at step 1.
- The footer line reads COMING instead of PREVIEW.

## When the camp opens (17 December 2026, the owner's change)

From 14 December it opened on every visit. Now it opens on a first visit (over any link) and again after an hour away:
an hour with no press, key or scroll in any tab, kept as `starmap.lastActive` in localStorage. A refresh or a quick
return goes straight to the map; a tab left open for an hour shows the camp when the explorer comes back to it.
SETTINGS > OPEN THE WELCOME SCREEN still opens it at any time. Built in `49f-landing.js` (`landingDue`,
`landingIfAway`); `test_landing_first_visit` covers the refresh, the return after two hours and the tab left open.
