# 0003. Plain TypeScript and canvas, not WebAssembly or WebGL

Status: accepted and in force. The game is built this way: sprites in `resources/js/sprite/`, effects and sound in
`resources/js/chaos/`, the governor's rules in `resources/js/chaos/governor.test.ts` and, in a browser, `e2e/chaos.spec.ts`.
Nothing in the app imports WebAssembly or WebGL.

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
- The frame guard covers performance, and the governor sheds effects when frames stall. A test on a real phone is still
  open: the browser tests use a phone-sized Chromium.
- Saving an image inside the Instagram and X browsers is still unconfirmed by research and by a real device.
