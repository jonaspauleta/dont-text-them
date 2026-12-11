# 0003. Plain TypeScript and canvas, not WebAssembly or WebGL

Status: accepted, and in force for all code so far. The game itself is not built yet (Tasks 4 to 9 in `docs/plan.md`).

## Context

Most visitors arrive from an Instagram story or an X post, inside that app's built-in browser. Research for the spec found
these browsers unreliable with WebAssembly and WebGL, and found no benchmark for many animated sprites on a mid-range
phone. A slower-looking page that always runs beats a faster one that sometimes shows nothing.

## Decision

- The browser game is plain TypeScript on a 2D canvas, plus the DOM. No WebAssembly and no WebGL in the main game.
- Sprites scale by whole numbers with smoothing off. Animation is code only: idle bob, lunge and hit flash.
- Sound is synthesised with Web Audio. No audio files and no image files for monsters.
- One governor (`resources/js/chaos/governor.ts`) allows effects: at most 3 flashes per second, and particles are dropped
  first when a frame runs long, then the notifications, ads and ticker if frames stall. What answers a tap is never dropped. Every effect asks it before it starts, and a
  flash it grants is shown once, on whichever surface draws it.

## Consequences

- Sharing sprite code between server and browser through WebAssembly was possible and is not used. The cost is the second
  generator, held in line by the golden vectors in 0002.
- Visual effects are limited to what 2D canvas and CSS do well. The mess comes from layering many small effects.
- The frame guard and a test on a real phone cover performance. The spec lists that real-phone check as an open item.
- Saving an image inside the Instagram and X browsers is still unconfirmed by research.
