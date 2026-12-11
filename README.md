# Don't Text Them

Your ex is a pixel monster. Beat it before you text it.

A small browser game. The server is [Laravel for Rust](https://laravel.com/rust); the page is Inertia, React and TypeScript. It needs no database, sets no cookies and stores nothing in the browser.

## Install

Requires Rust 1.100.1 (pinned in `rust-toolchain.toml`) and Node 24. `npm ci` also enables the git hooks in `.githooks/`.

```sh
npm ci
cp .env.example .env
cargo run -- key:generate
npx playwright install chromium
```

## Build

```sh
npm run build
cargo build --release
```

## Run

```sh
SERVER_PORT=8787 ./target/release/dont-text-them
```

Then open http://127.0.0.1:8787. For development with hot reload, run `npm run dev`.

## Test

`npm run verify` runs every check below in order and stops at the first failure. `npm run verify -- --skip-e2e` leaves out
the browser tests. CI runs the same commands.

| Step | Command |
| --- | --- |
| Rust format | `cargo fmt --check` |
| Rust lint | `cargo clippy --all-targets -- -D warnings` |
| TypeScript lint and format | `npm run check` |
| TypeScript types | `npm run types:check` |
| TypeScript unit tests (Vitest) | `npm test` |
| Rust feature tests | `cargo test` |
| Asset build | `npm run build` |
| First-load size budget | `npm run budget` |
| Release build | `cargo build --release` |
| Browser tests (Playwright) | `npm run e2e` |

The unit tests compare 200 sprites, a hash of all 2,024 and the sprite data against golden vectors in
`tests/golden/sprites.json`, and draw all 2,024 to check that no two match. After changing the art or the generator on purpose, raise `version` in
`resources/data/sprite.json` and run `npm run golden`. With `APP_ENV=local`, `/debug/sprites` shows 60 monsters at 6x,
as in [docs/sprites.png](docs/sprites.png).

## More

- [CONTRIBUTING.md](CONTRIBUTING.md): how to work on it, the definition of done, the content rules.
- [docs/decisions/](docs/decisions): why it is built this way.
- [harness/](harness): how AI agents made it, with the scripts and prompts they ran.
- [LICENSE.md](LICENSE.md): MIT.
