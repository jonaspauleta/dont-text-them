# Contributing

Don't Text Them is a joke built to a serious standard. A change is welcome when it keeps both.

## Run it

You need Rust 1.100.1 (pinned in `rust-toolchain.toml`) and Node 24.

```sh
npm ci                       # also points git at .githooks
cp .env.example .env
cargo run -- key:generate
npx playwright install chromium
npm run dev                  # the app and Vite, with reload
```

The app listens on `SERVER_PORT` from `.env` (8787). `.env.example` lists the settings, among them `SHARE_RENDERS` (how many
share images are drawn at once, 2) and `TEST_HOOKS`. The README lists the build and run commands.

## Checks and hooks

`npm run verify` runs every check CI runs on every push and stops at the first failure. `npm run verify -- --skip-e2e`
leaves out the browser tests, which need a release build and Chromium. CI adds one check on pull requests only, `npm run
golden:check` against the pull request's base commit: a change
to the sprite art needs a higher `version` in `resources/data/sprite.json` and a fresh `npm run golden`.

The browser tests (`npm run e2e`) start the release binary with `TEST_HOOKS=true`, which lets `?test=1` and `#debug` in
the address work. A server without it ignores both, so leave it out of `.env` unless you are driving the game by hand.

`npm ci` enables two git hooks from `.githooks/`, with no extra tool:

- `pre-commit` runs `cargo fmt --check` and `npm run check`.
- `pre-push` runs `npm run verify -- --skip-e2e`.

To skip a hook once, for example for a work-in-progress commit on your own branch, add `--no-verify`:
`git commit --no-verify` or `git push --no-verify`. CI still runs everything.

## Done means

1. `npm run verify` passes.
2. You have read your own diff as a reviewer would: every requirement met, nothing added that was not asked for, clear
   names, tests that assert behaviour, and no warnings in the output.
3. A decision record in `docs/decisions/` is updated if your change makes it untrue.

Commit messages are conventional: `feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`.

## Rules that do not bend

- The app sets no cookie (the hosting edge may add one bot-check cookie of its own) and stores nothing in the browser. There
  is no database.
- Nothing covers the bottom 40% of the game screen. The line to the receipts stays out of the fights, and every in-game
  screen fits a phone at 390 by 844 and at 390 by 664 pixels without scrolling.
- First load stays under 150 KB gzipped. `npm run budget` checks it.
- Sprites and effects are drawn by code. There are no image files for monsters.
- Copy is deadpan and never explains the joke, and it never borrows from an existing game, film, show or messaging app.
  Exes are "they" or "your ex". No slurs, no real people, and no jokes about bodies, looks or weight.

The full content rules, with the rest of the list, are in the "Rules you must not break" section of `AGENTS.md`. That
file is the single source, and the first one a coding agent reads.
