# Decision records

One short file per decision that would be expensive to reverse. Each says what prompted it, what was decided and what
follows, and states plainly what is built and which code and tests cover it. A change that makes a record untrue updates it.

| Record | Status |
| --- | --- |
| [0001 Zero storage and no database](0001-zero-storage-and-no-database.md) | Built; `tests/game.rs` and two browser tests cover it |
| [0002 One seed, two renderers, checked by golden vectors](0002-one-seed-two-renderers.md) | Built in TypeScript and Rust; the golden file and `npm run golden:check` hold them together |
| [0003 Plain TypeScript and canvas, not WebAssembly or WebGL](0003-plain-typescript-and-canvas.md) | Built; the governor and the game are in `resources/js/` |
| [0004 A live layer with no identity and no scheduler](0004-live-layer-without-identity-or-scheduler.md) | Built; not yet run against a real Reverb cluster or Valkey cache |
| [0005 The 150 KB first-load budget](0005-first-load-budget.md) | Built; `npm run budget` and `npm run lighthouse` run in `npm run verify` and CI |
| [0006 Originality rules for the genre](0006-originality-rules-for-the-genre.md) | Built; `resources/js/game/data.test.ts` checks the data and copy |

The design behind these records is in [the spec](../spec.md) and [the plan](../plan.md), which are history now. What
shipped, and where it differs, is in [shipped.md](../shipped.md).
