# 0002. One seed, two renderers, checked by golden vectors

Status: accepted. Built in TypeScript (`resources/js/sprite/`, Task 4) and in Rust (`src/sprite/`, Task 5), both
checked against the golden file (`resources/js/sprite/golden.test.ts` and `tests/sprite_golden.rs`).

## Context

The browser draws each monster, and the server must draw the identical monster on share images. A visitor sees their own
three red flags in the sprite, so the same three flags must always give the same pixels.

## Decision

- A monster is a 32 by 32 indexed-colour sprite built from a body template, parts chosen by the three flags, and a palette.
- The seed key is the three flag ids sorted alphabetically and joined with dots, for example
  `always-busy.replies-k.situationship`. The version stays out of the key, so share links never carry it.
- The random source is Mulberry32, seeded with the 32-bit FNV-1a hash of `{version}:{stream}:{seedKey}`. Each use names
  its own stream (`sprite`, `name`), so adding draws to one never moves another. Both are unsigned 32-bit integer
  arithmetic, so two languages reproduce them exactly. `resources/js/sprite/prng.ts` spells out every step.
- The flags show in the monster: the type two flags share (or else the first flag's) picks the body, another type picks
  the palette, and each flag puts its own icon in a slot (a thought bubble, the hand, a red flag on the back). The seed
  only picks the eyes and the mouth. `drawMonster` in `resources/js/sprite/generate.ts` documents the layer order.
- Every table the renderer needs (bodies, faces, icons, frames, slots, palettes and the pixel font) lives in one shared
  file, `resources/data/sprite.json`, read by TypeScript and Rust. Bitmaps are rows of text, one character per pixel:
  `.` is transparent and `1` to `f` are palette indexes.
- TypeScript draws in the browser. Rust draws on the server. A golden file, `tests/golden/sprites.json`, holds the
  SHA-256 of the pixels followed by the palette, plus the monster name and level, for 200 seeds spread evenly over all
  2,024, and both test suites compare against it.
- Changing the generator or the data means raising the version and running `npm run golden`. The golden file also
  holds a SHA-256 of the shared data without its version, so a font change counts, and one SHA-256 over all 2,024
  sprites, so a change outside the 200 seeds counts. `npm run golden` compares with the committed file and refuses to
  write a changed file at the same version. On a pull request, CI runs `npm run golden:check`, which compares
  the golden file with the one at the pull request's base commit and fails when it changed without a higher version.

## Consequences

- The generator exists twice. The golden test is what keeps the two copies from drifting, and it fails the build on any
  difference.
- 24 flags give 2,024 possible monsters, and no two share pixels: a unit test draws all of them.
- A link keeps the same three flags across deploys, but a version bump changes the monster they draw, so it should happen
  only when the art or the generator changes on purpose. Share images at the same address change with it, so they are
  cached for one day and not marked immutable. Nothing in this repository purges the edge cache, so a new monster at an
  old address can take a day to reach everyone.
