# 0005. The 150 KB first-load budget

Status: accepted and built. `tools/check-budget.mjs` runs in `npm run verify` and in CI.
Not built yet: the Lighthouse score check (Task 13 in `docs/plan.md`).

## Context

Visitors open the page on a phone, on mobile data, inside an in-app browser, and the joke has to land within 5 seconds.
Every feature that is not needed to reach the flag picker competes with that.

## Decision

- First load is everything needed to reach the flag picker: at most 150 KB of gzipped JavaScript and CSS.
- The budget script reads the build manifest, follows static imports from the entry pages, gzips each file, and fails the
  build above the limit. Dynamic imports are not counted, which is the point of them.
- Everything after the picker is split into chunks and may be prefetched after first paint: the fight (every screen
  after the picker, `resources/js/ui/FightScreen.tsx`) and the chaos layers with the sound code
  (`resources/js/chaos/Chaos.tsx`), fetched together once the picker has painted and awaited together before the flags
  can be tapped; then the live client and the debug panel. The test hooks and `#debug` never enter the first load.
- What the first load does hold of the chaos code is small: the governor, the mute and CALM switches and what they
  remember, which the stage itself reads.

## Consequences

- A new dependency has to earn its bytes. Heavy client code is loaded lazily or not at all.
- The budget counts gzip, because that is what a server can promise without knowing the visitor's browser.
- The size of the first load is a number the `/slop` page can quote, because the script measures it (`npm run slop:stats`).
- The `/slop` page has a chunk and a stylesheet (`resources/css/slop.css`) of its own, so it adds nothing to the first load.
  The one line under the game's panels, which links to it, is part of the first load. The `slop` lines of `copy.json` are left
  out of the game's bundle by `vite.config.ts`, because the server fills them in and sends them with the page.
- A budget failure blocks a merge like a failing test, so there is no quiet drift.
