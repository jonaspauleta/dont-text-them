# Don't Text Them

Your ex is a pixel monster built from three red flags you pick, and you beat it before you text it. It is a one-page
browser game at [donttextthem.lol](https://donttextthem.lol), and every line of its code was written by AI agents.

<p align="center"><img src="docs/game.png" width="300" alt="A fight against THE UNLABELED LOVEBOMBER: the monster on a dark stage, the two bars, the log and four moves."></p>

![Sixty monsters from the sprite generator, each with its name.](docs/sprites.png)

## How it works

- **The session.** The whole game is one state machine in `resources/js/game/session.ts`: pick, reveal, the fight
  with the ex, the cookie boss, the rounds against yourself, the countdown and the result. The rules are pure functions;
  the clock and the randomness come in as arguments, so a test can play a whole game.
- **Two renderers and the golden test.** The three flags sorted make a seed key, and the seed key makes a 32 by 32
  sprite. TypeScript draws it on a canvas in the browser and Rust draws it on the server for share images, from the
  same `resources/data/sprite.json`. Both test suites check their pixels against the shared golden vectors in
  `tests/golden/sprites.json`.
- **The governor.** Every effect asks one governor before it starts. It allows at most 3 flashes in any second, drops
  particles when frames slow down, and nothing is ever drawn over the bottom 40% of the screen.
- **The live layer.** Pages beat every 30 seconds with a random id kept only in memory; the server counts them under a
  hashed key in the cache. Between 02:00 and 02:59 local time a shared boss comes up for everyone in the same time zone,
  over Reverb. The game works without any of it.
- **Zero storage.** No database, no session, nothing in localStorage, sessionStorage or IndexedDB. Cookies: the app sets
  none, and the hosting edge may add one bot-check cookie of its own. Your typed name never leaves the browser. Tests
  check all of this.

The reasons are in [docs/decisions/](docs/decisions). The original [spec](docs/spec.md) and [plan](docs/plan.md) are
history now: [docs/shipped.md](docs/shipped.md) says where the build differs from them.

## Stack

[Laravel for Rust](https://laravel.com/rust) 0.3 on the server, Inertia, React 19, TypeScript and Tailwind 4 in the
browser, built with Vite Plus. Shared state lives in the cache: memory locally, Valkey in production.

## Run it

Needs Rust 1.100.1 (pinned in `rust-toolchain.toml`) and Node 24.

```sh
npm ci
cp .env.example .env
cargo run -- key:generate
npm run build
cargo build --release
SERVER_PORT=8787 ./target/release/dont-text-them
```

Then open http://127.0.0.1:8787. `npm run dev` runs it with hot reload.

## Test it

```sh
npx playwright install chromium
npm run verify
```

`npm run verify` runs every check CI runs, in order, and stops at the first failure: Rust format, lint and tests,
TypeScript format, lint, types and unit tests, the asset build, the first-load budget, the release build, the browser
tests and Lighthouse. `npm run verify -- --skip-e2e` leaves out the last two. [AGENTS.md](AGENTS.md) lists each
command on its own.

## Numbers

Measured on 2026-12-11, at revision `9646d29`. The build numbers come from [slop/build.json](slop/build.json), which `npm run slop:stats`
writes; the live numbers from [docs/stack-proof.md](docs/stack-proof.md).

| Measure | Result |
| --- | --- |
| Tests | 820: 112 Rust, 562 unit, 146 in a browser |
| First load | 136,517 bytes of gzipped JavaScript and CSS, of a 150,000 budget |
| Loaded later | fight and cookie boss 15,399 bytes, chaos 6,814, live 2,806, debug 579 |
| Code | 4,511 lines of Rust, 17,790 of TypeScript |
| Live proof | 2,000 simulated visitors for 5 minutes at 4 broadcasts a second, the worst case (the game sends about one a second) |
| Messages | 2,400,000 expected, 2,400,000 received, 0 connections dropped |
| p95 latency | 36 ms, on one machine |

Lighthouse's mobile profile must score at least 90 for performance and 95 for accessibility on every CI run. Measured
on 2026-12-11 against a local release build, as the median of three runs: performance 99, accessibility 100.

## How it was made

AI agents wrote it, from the plan to this file. [/slop](https://donttextthem.lol/slop) shows the receipts: which models,
how many tokens, and what the human said. [harness/](harness) holds the scripts and prompts they ran, and
[CONTRIBUTING.md](CONTRIBUTING.md) says how to work on it.

Released under the [MIT licence](LICENSE.md).

Built by João (@jonaspauleta): [Instagram](https://instagram.com/jonaspauleta), [X](https://x.com/jonaspauleta).
Source at [github.com/jonaspauleta/dont-text-them](https://github.com/jonaspauleta/dont-text-them).
