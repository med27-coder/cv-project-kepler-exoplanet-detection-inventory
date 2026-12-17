# Review of 17 Dec 2026: the click sound (v1.9.9.9.9.7) and the CLAUDE.md split

Five findings from `/code-review` on commits 87ef7ad (the click sound) and a7ba6fa (1.9.9.9.9.7 and the move of the
`web/src` roles into `web/CLAUDE.md`). All are nits: nothing is broken for players today. For each: what goes wrong, the
root cause, whether an existing check already covers it, and the proposed fix. **Applied 17 Dec in 1.9.9.9.9.7.1** (the
owner agreed to all five).

## Overlap with the other checks

None of the five repeats an earlier review round. Those rounds were about saved journeys and the screen-reader labels,
and are fixed and tested. What the existing checks already cover:

| Finding | Already caught by | Gap |
|---|---|---|
| 1. stacked clicks after a resume | nothing | no test suspends the audio |
| 2. tick after a drag | nothing | the browser test clicks the map but never drags it |
| 3. a last tick when switching it off | `test_click_sound_plays_until_switched_off` *relies* on the order instead of checking it | the test can flake |
| 4. a broken sentence in CLAUDE.md | nothing (prose) | none needed |
| 5. rules only in `web/CLAUDE.md` | partly: NASA quotes word for word are enforced by `build_solar_system.py --check` and `tests/test_solar_system.py`; egg craft shown as ??? by `test_craft_on_the_way_are_sourced_and_eggs_stay_hidden` | "drafts go to the owner first" and "no 'landed' for a craft that missed" have no mechanical check |

## 1. Several presses during a suspended sound play as one loud burst

- **What happens:** after a phone call or a slow wake, every press adds `ctx.resume().then(playClick)`. When the audio
  wakes, all of them start at the same instant and add up.
- **Root cause:** the handler treats each click on its own and has no idea a wake is already under way. The fanfare
  has the same shape (`fanfare()` also chains `.then`), but fanfares are rare, so it never shows there.
- **Fix:** keep one pending wake (`let waking = null`). While it is pending, a press adds nothing; when it resolves,
  play a single click. Apply the same guard to `fanfare()`, so a fanfare that waits is played once.
- **Test:** in the browser, suspend the context, click three times, resume, and expect exactly one 1400 Hz tone.

## 2. A tick at the end of every drag of the map

- **What happens:** the map pans on pointer moves and acts on `pointerup`. The browser still fires a `click` when the
  button is released, and `CLICKABLE` includes `canvas`, so a drag ends with a tick. A click on empty sky ticks too.
- **Root cause:** the click sound sits apart from the map's own input code, so it cannot see that code's knowledge
  that the press was a drag (`drag.moved` in `10-map.js`, the same in `25-system-controls.js` and the universe view).
- **Fix:** listen to `pointerdown`/`pointerup` in the click-sound code, and skip the sound when the pointer moved more
  than 5 px. That is the same threshold `10-map.js` uses; keep it in one constant and use it in both places. Keep
  `canvas` in the list: a click on the map does select systems.
- **Test:** drag the map 100 px and expect no tone; a still click on it plays one.

## 3. Switching the click sound off plays one last click

- **What happens:** the sound listener runs in the capture phase, so it reads `progress.clicks` (still true) before the
  checkbox's `change` handler sets it to false.
- **Root cause:** an ordering dependency that nobody chose: capture runs before the setting's own handler.
- **Fix:** read the box itself for that one press: skip the sound when the target is `#set-clicks` and it is now
  unchecked (the box flips before `click` is dispatched). Ticking it back on still clicks, which confirms it works.
- **Test:** the existing test should wait until the tone count has settled before it records `after`, then assert that
  unticking adds no tone. That also removes the flakiness.

## 4. CLAUDE.md's Tooling sentence was left as a fragment

- **What happens:** cutting the plugin list (the /doctor trim) left "Tooling: the project's plugins (...), so edits come
  back with diagnostics." That reads badly and no longer says that the LSP plugins give the diagnostics.
- **Root cause:** a mechanical cut made inside a sentence, with no read-back of the result.
- **Fix:** "Tooling: the project enables language-server and security plugins (`.claude/settings.json`; configs: ...),
  so edits come back with diagnostics." The list stays derivable from the settings file.

## 5. Content rules now load only when working under `web/`

- **What happens:** the roles list moved to `web/CLAUDE.md` carried content rules that also bind scripts outside
  `web/` (`make_moon_art.py`, `build_solar_system.py`, the tours and journal exporters). A session editing those never
  sees the rules.
- **Root cause:** the split moved the whole bullet. It treated the bullet as a per-file description, but parts of it
  are project-wide rules.
- **Fix:** move back into the root file's star-map section one short "Content rules" bullet, covering the rules
  without a mechanical check:
  - pixel-art drafts go to the owner before they replace anything on the map;
  - a craft that missed is never described as "landed": use GCAT's own words;
  - no temperature or air in IF YOU COULD GO THERE where the data has none;
  - an easter egg's name stays hidden until found.

  The NASA quote rule and the ??? rule are enforced by the builder and tests, so the root can name them in a few words
  ("NASA's lines are quoted word for word; the builder checks them"). `web/CLAUDE.md` keeps the per-file roles. This
  adds about 120 est. tokens back to the root file; the split still saves about 900.

## Order to apply

1. Findings 3 and 1 first (the test fix makes CI steady, then the wake guard).
2. Finding 2 (the shared drag threshold).
3. Findings 4 and 5 (CLAUDE.md wording; no code).
4. Ship as 1.9.9.9.9.7.1, a small follow-up, with "Fixed: the click no longer plays after dragging the map." Hold it
   until the owner agrees.
