# Don't Text Them

A one-page browser game ("Your ex is a pixel monster. Beat it before you text it.") on Laravel for Rust (`laravel-rust =0.3.0`),
Inertia v3, React 19, TypeScript, Tailwind 4 and Vite Plus. The code is public and meant to read like a well-kept Laravel
application. The code and `docs/decisions/` (the reasons behind big choices) are the truth. `docs/spec.md` and `docs/plan.md` are the
design as approved before the build, kept as history; `docs/shipped.md` says where the build differs.

## Commands

- `npm run verify` runs, in order, every check CI runs on every push, and stops at the first failure. Run it before you say
  anything is done. CI adds one check on pull requests only: `npm run golden:check` against the pull request's base commit.
- `npm run verify -- --skip-e2e` leaves out the browser tests and Lighthouse. The pre-push hook runs this.
- Rust: `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (filter by name: `cargo test game`).
- Frontend: `npm run check` (format and lint, `check:fix` repairs), `npm run types:check`, `npm test` (Vitest).
- Assets and size: `npm run build`, then `npm run budget`. `npm run lighthouse` audits `/` with the mobile profile against the
  release binary (three runs; the median of each category must reach performance 90 and accessibility 95).
- The numbers on `/slop`: `slop/ledger.json` is kept by the build, and `npm run slop:stats` rewrites `slop/build.json`. It refuses
  a tree with changes, builds the assets and the release binary itself, runs every test suite and names the revision it
  measured. Commit the file and run `cargo build --release` again: both files are compiled into the binary and served at
  `/slop` and `/slop/build.json`.
- Browser tests: `npm run e2e`. They start `target/release/dont-text-them`, so run `cargo build --release` first. They open
  the game at `?test=1`, which gives them `window.__game` and a clock that moves only when they say so (`resources/js/ui/test-hooks.ts`);
  `fire` and `stats` there drive the effects and read the governor, `played` reads the time the fights took and `now` the game's clock. `#debug` in the address shows the governor's numbers.
  Both work only on a server started with `TEST_HOOKS=true` (`playwright.config.ts` and `tools/release-server.mjs` do; put it in
  `.env` for `npm run dev`). The setting is off by default, so a copied test address plays like any other.
- README picture: `node tools/screenshot.mjs` rewrites `docs/game.png` from the release build.
- Sprites: `npm run golden` rewrites `tests/golden/sprites.json`. Run it only after raising `version` in
  `resources/data/sprite.json`; `npm run golden:check -- <base-ref>` fails when the file changed without a higher version. With `APP_ENV=local`, `/debug/sprites` shows 60 monsters for judging the art.
- Development server: `npm run dev` restarts Rust when its sources, `.env`, `resources/data` or `slop` change. Framework commands: `cargo run -- <command>` (for example `route:list`).

## Directory map

Directories appear as the plan reaches them.

- `src/` is the Rust application. `src/http/handlers/` holds handlers, `src/routes/` routes, `src/config/` configuration.
- `src/sprite/` and `src/card/` render sprites and share images, drawn off the request threads `SHARE_RENDERS` at a time
  (2 by default; a request that finds every place taken gets `503`). `src/live/` holds live-layer state, and `src/icon.rs` the site's icons.
- `resources/data/` is game data and copy as JSON, read by both TypeScript and Rust.
- `resources/js/game/` is pure battle rules and the session state machine. `sprite/`, `chaos/`, `live/` and `ui/`
  sit beside it; `pages/` holds Inertia pages.
- `tests/` holds Rust tests, `resources/js/**/*.test.ts` unit tests, `e2e/` browser tests.
- `slop/` holds the numbers the `/slop` page prints, and `src/slop/` reads them.
- `tools/` holds developer scripts. `harness/` records how agents built the project. `docs/decisions/` holds decision records.

## Rules you must not break

- **Zero storage.** The app sets no cookie (the hosting edge may add one bot-check cookie of its own) and writes nothing to localStorage, sessionStorage or IndexedDB. The app has no
  session, no CSRF token and no cookie middleware. A visitor's typed name never leaves the browser.
- **No database, no accounts, no authentication.** Shared state lives in the cache. Nothing may need a database to build,
  test or run.
- **The browser game is plain TypeScript, a 2D canvas and the DOM.** No WebAssembly, no WebGL, no runtime AI calls, no
  image files for monsters.
- **The bottom 40% of the game screen is never covered.** At most 3 flashes per second, enforced by one governor. The game
  never misreports the visitor's own numbers. The single-player game works with the network blocked once the flag chips can be tapped.
- **The footer.** The line to the receipts shows on the picker, the result screen, `/slop` and the 404 page, and never in a
  fight. Every in-game screen fits a phone at 390 by 844 and at 390 by 664 pixels without scrolling; the result may scroll.
- **First load is at most 150 KB gzipped** of JavaScript and CSS. `npm run budget` enforces it. Later screens are code-split.
- **Content rules for all visible copy.** Deadpan, and it never explains the joke. It aims at behaviours, at the visitor,
  at the game and at the absurd. Exes are "they" or "your ex", never gendered. No slurs, and no jokes about bodies, looks,
  weight, race, religion, sexuality, disability or mental illness. No real people, except the closing quote signed "Marcus Aurelius, probably". No real brands, except that `/slop`
  names the tools really used. Nothing borrowed from an existing game, film or show (no names, creatures, items,
  catchphrases, fonts, sounds or screen layouts), no capture or throwing mechanic, and nothing that looks like a real
  messaging app. Copy comes
  from `content/jokes.json` (laugh 4 or 5, no flag) unless a task says otherwise.
- **Framework docs first.** Laravel for Rust is newer than your training data. Before using a framework API, read the
  version-matched docs through the `writing-laravel-rust-apps` skill, or at https://laravel.com/rust/docs. Never guess an
  API from Laravel PHP or another Rust framework.

## Craft rules

- Small files, one job each, plain names. Game data lives in `resources/data/`, never in code. Game rules are pure
  functions with no rendering and no clock or randomness inside: both arrive as arguments.
- Check sibling files before adding code and match them. Handlers stay lean and resource-oriented. Prefer shallow,
  direct Rust over layers of indirection.
- Comments only for a non-obvious why. Tests assert behaviour, and test output carries no warnings.
- New dependencies need a stated reason. Prefer none.
- Everything committed is held to this bar: workflows, scripts, test setup, configuration, docs and this file. Nothing
  stock, nothing left over, nothing decorative. A tool script starts with a usage comment and returns a meaningful exit code.
- Conventional commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- When a change makes a decision record in `docs/decisions/` untrue or finishes a part of it, update the record.

## Done means

1. `npm run verify` passes, with the browser tests when you can run them.
2. You read your own diff as a reviewer would: every requirement met, nothing built that was not asked for, names and
   tests clear, no warnings in the output.

## Skills

Load the skill under `.agents/skills/` for the area you work in. The framework generated them for a larger starter, so
ignore their passages on databases, sessions and authentication: this project has none.

- `writing-laravel-rust-apps` finds the version-matched docs and covers structure, handlers and Rust style.
- `validation-and-input` covers typed request bodies (`Valid<T>`) and query structs (`Query<T>`).
- `queues-and-workflows` covers events, listeners and broadcasting.
- `testing-laravel-rust-apps` covers feature tests and subsystem fakes.
- `inertia-frontend` covers Inertia v3, React, shared props and Vite Plus assets.
- `upgrading-laravel-rust` covers moving the pinned `laravel-rust` version.
