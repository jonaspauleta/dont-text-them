# Decision records

One short file per decision that would be expensive to reverse. Each says what prompted it, what was decided and what
follows, and states plainly whether it is built yet. The task that builds or changes a decision updates its status.

| Record | Status |
| --- | --- |
| [0001 Zero storage and no database](0001-zero-storage-and-no-database.md) | Built for the skeleton; session tests to come |
| [0002 One seed, two renderers, checked by golden vectors](0002-one-seed-two-renderers.md) | Built in TypeScript; Rust renderer to come |
| [0003 Plain TypeScript and canvas, not WebAssembly or WebGL](0003-plain-typescript-and-canvas.md) | In force; the game is not built yet |
| [0004 A live layer with no identity and no scheduler](0004-live-layer-without-identity-or-scheduler.md) | Not built yet |
| [0005 The 150 KB first-load budget](0005-first-load-budget.md) | Built; Lighthouse check to come |
| [0006 Originality rules for the genre](0006-originality-rules-for-the-genre.md) | Written down; automated check to come |

The product and build facts behind these records are in [the spec](../spec.md) and [the plan](../plan.md).
