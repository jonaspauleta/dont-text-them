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

The app listens on `SERVER_PORT` from `.env` (8787). The README lists the build and run commands.

## Checks and hooks

`npm run verify` runs every check CI runs and stops at the first failure. `npm run verify -- --skip-e2e` leaves out
the browser tests, which need a release build and Chromium.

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

- The page sets no cookie and stores nothing in the browser. There is no database.
- First load stays under 150 KB gzipped. `npm run budget` checks it.
- Sprites and effects are drawn by code. There are no image files for monsters.
- Copy is deadpan and never explains the joke. It aims at behaviours, at the visitor, at the game and at the absurd.
  Exes are "they" or "your ex". No slurs and no jokes about bodies, looks, race, religion, sexuality, disability or mental
  illness. No real people. No real brands, except that `/slop` names the tools really used. Nothing borrowed from an
  existing game, film or show.

`AGENTS.md` holds the full rules, and is the first file a coding agent reads.
