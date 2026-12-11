# 0002. One seed, two renderers, checked by golden vectors

Status: accepted. Not built yet: the generator is Task 4 and the Rust renderer is Task 5 in `docs/plan.md`.

## Context

The browser draws each monster, and the server must draw the identical monster on share images. A visitor sees their own
three red flags in the sprite, so the same three flags must always give the same pixels.

## Decision

- A monster is a 32 by 32 indexed-colour sprite built from a body template, parts chosen by the three flags, and a palette.
- The seed key is the three flag ids sorted alphabetically and joined with dots, for example
  `always-busy.keeps-hoodie.sends-k`. The random source is a small integer-only generator (32-bit operations, no floating
  point), seeded from a hash of the seed key plus the data version, so two languages can reproduce it exactly. The version
  stays out of the key, so share links never carry it.
- Part tables, palettes and the pixel font live in one shared file, `resources/data/sprite.json`, read by TypeScript and Rust.
- TypeScript draws in the browser. Rust draws on the server. A golden file, `tests/golden/sprites.json`, holds the
  SHA-256 of the pixels followed by the palette, plus the monster name, for 200 seeds, and both test suites compare against it.
- Changing the generator or the data means raising the version and regenerating the golden file.

## Consequences

- The generator exists twice. The golden test is what keeps the two copies from drifting, and it fails the build on any
  difference.
- 24 flags give 2,024 possible monsters, and no two may share pixels.
- A link keeps the same three flags across deploys, but a version bump changes the monster they draw, so it should happen
  only when the art or the generator changes on purpose.
