# DON'T TEXT THEM — implementation plan

> This is the plan as approved on 2026-12-11, before the build, kept as it was. It is history: the code differs in
> places, and [docs/shipped.md](shipped.md) says where.

Spec: `docs/spec.md` (binding). This plan argues from it. Where they disagree, the spec wins.

Branch: `build/v1`. Each task is implemented, reviewed and fixed before the next starts.

## Global Constraints

These bind every task.

**Stack**
- Laravel for Rust, `laravel-rust = "=0.3.0"`, Rust 1.100.1, Inertia v3 + React 19 + TypeScript + Tailwind 4 + Vite Plus. The skeleton is already at the repository root.
- The framework is newer than any model's training data. Before using a framework API, read the version-matched docs through the `writing-laravel-rust-apps` skill in `.agents/skills/`, or https://laravel.com/rust/docs. Never guess an API from Laravel PHP or from another Rust framework.
- No database, no sessions, no authentication, no user accounts. Shared state lives in the cache (memory locally, Valkey in production).
- The browser side of the game is plain TypeScript on a 2D canvas plus DOM. No WebAssembly, no WebGL, no runtime AI calls.
- New dependencies need a reason stated in the task report. Prefer none.

**Local environment**
- Never connect to the Postgres on 127.0.0.1:5432. It belongs to another project. Nothing in this project may need a database to build, test or run.
- Port 8000 is taken on this machine. Run the app with `SERVER_PORT=8787`.
- Do not install global tools and do not change files outside this repository.
- Stop every process you start.

**Product rules**
- The page sets zero cookies and writes nothing to localStorage, sessionStorage or IndexedDB.
- A visitor's typed name never leaves the browser.
- The bottom 40% of the game screen (bars, log, move chips) is never covered by anything. All chaos lives in the top 60%.
- At most 3 flashes per second, always, enforced by one governor.
- The game never misreports the visitor's own numbers.
- The single-player game works with every network request blocked from the moment the flag chips can be tapped. The chips stay disabled until the fight code has arrived, so a visitor can never start a session that cannot finish.
- First load (everything needed to reach the flag picker) is at most 150 KB of gzipped JavaScript and CSS. Later screens are code-split and may be prefetched after first paint.
- No image files for monsters. Sprites are drawn by code.

**Content rules** (all visible copy)
- Deadpan, never explains the joke. Aims at behaviours, at the visitor, at the game and at the absurd.
- Exes are any gender: "they" or "your ex". No gendered pronouns.
- No slurs. No jokes about bodies, looks, weight, race, religion, sexuality, disability or mental illness.
- No real people, except the closing quote, which the spec signs "Marcus Aurelius, probably". No real brands, except that `/slop` names the tools really used.
- Nothing borrowed from an existing game, film or show: no names, creatures, items, catchphrases, fonts, sounds or screen layouts. No capture or throwing mechanic. Not the look of any real messaging app.
- Copy comes from `content/jokes.json` (lines with laugh 4 or 5 and no flag) unless a task says otherwise.

**Code craft** (the repository will be public)
- Rust: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test` pass.
- TypeScript: strict mode, `npm run types:check`, `npm run check` and `npm test` pass with zero warnings.
- Small files with one job each. Plain names. Game data lives in `resources/data/`, separate from code. Game rules are pure functions with no rendering inside.
- Comments only for a non-obvious why.
- Follow `AGENTS.md` and match the patterns already in the codebase.
- Tests assert behaviour. Test output is free of warnings.
- Conventional commit messages. End every commit message with the two attribution lines your session gives you: a `Co-Authored-By` line that names the model that made the commit, and the `Claude-Session` line.
- The public address is `https://donttextthem.lol`. Code reads it from the application URL setting (`APP_URL`) and never hard-codes a host.
- Commit on `build/v1`. Do not push, merge or switch branches.

**Harness craft** (the owner called this "dead important")
- Everything committed is part of the product and is held to the same bar as application code: CI workflows, tool scripts, test setup, agent instructions (AGENTS.md, skills), configuration and docs.
- Nothing stock or leftover: every file, config entry, dependency and script is there for a reason and says what it is for.
- Tool scripts are small, start with a short usage comment, return meaningful exit codes and print output a person can read.
- CI fails closed and runs the same commands a developer runs locally.
- Docs are short, accurate and current. A reader who knows Laravel should feel at home.

**Directory map** (create as tasks need them)
- `resources/data/` — game data and copy as JSON, read by both TypeScript and Rust.
- `resources/js/game/` — pure battle rules and the session state machine.
- `resources/js/sprite/` — the sprite generator and canvas drawing.
- `resources/js/chaos/` — effects, the governor, sound.
- `resources/js/live/` — the live layer client.
- `resources/js/ui/` — React components. `resources/js/pages/` — Inertia pages.
- `src/sprite/` — the Rust sprite generator. `src/card/` — share image rendering.
- `src/live/` — live layer state. `src/http/handlers/` — request handlers.
- `tests/` — Rust tests. `resources/js/**/*.test.ts` — unit tests. `e2e/` — browser tests.
- `tools/` — developer scripts (load test, budget check, golden vectors).
- `harness/` — how the project was built by agents: orchestration scripts, prompts, routing and the build log.
- `docs/decisions/` — short decision records.

---

### Task 1: Lean, cookie-free skeleton with test harness

**Goal:** strip the generated skeleton down to what this product needs, prove zero cookies, and set up every kind of test so later tasks only add cases.

**Requirements**
1. Remove the database, sessions, authentication and CSRF from the application: the `database-postgres` feature, the `User` model, migrations, seeders, `refresh_database` in the test builder, session and cookie middleware (`StartSession`, `PreventRequestForgery`, `EncryptCookies`), the session read in `HandleInertiaRequests`, and the stock `inspire` command and welcome artwork. Keep the cache (memory store by default). Update `.env.example` to match. If the framework cannot build without a database feature, stop and report BLOCKED with the evidence.
2. `GET /` renders an Inertia page `Game` whose only content for now is the premise line: "Your ex is a pixel monster. Beat it before you text it." The same line must be present in the raw HTML response before any script runs. Put it in the root view so it works with JavaScript disabled, and let the page replace it on mount.
3. `GET /up` stays as the health check.
4. Rust feature tests: `GET /` returns 200, contains the premise line, and sets no cookie (assert there is no `Set-Cookie` header). `GET /up` returns 200.
5. Add Vitest for TypeScript unit tests (`npm test`), with one real test of a small pure helper you need anyway.
6. Add Playwright for browser tests (`npm run e2e`) in `e2e/`, using one phone-sized Chromium project (390 by 844, touch enabled). It starts the release binary on port 8787 itself. One test: load `/`, see the premise line, then assert that `document.cookie`, localStorage, sessionStorage and the IndexedDB database list are all empty.
7. Add `tools/check-budget.mjs` (`npm run budget`): after `npm run build`, it reads the build manifest, sums the gzipped size of the JavaScript and CSS needed for the entry page, prints the number and fails above 150 KB.
8. Replace `.github/workflows/ci.yml`: no Postgres service; run fmt, clippy, cargo test, types, check, unit tests, build, budget and the browser tests.
9. README: replace the stock text with a short project description and exact commands for install, build, run, and each kind of test.

**Done when:** `cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test && npm run types:check && npm run check && npm test && npm run build && npm run budget && cargo build --release && npm run e2e` passes with no database running, and `curl -sD - -o /dev/null http://127.0.0.1:8787/` shows no `Set-Cookie`.

---

### Task 2: Realtime proof and load-test tool

**Goal:** prove the live transport before any feature depends on it.

**Requirements**
1. Enable Reverb broadcasting per the framework docs: the cargo feature for the local server, the environment variables in `.env.example`, and the client packages (`@laravel/echo-react`, `laravel-echo`, `pusher-js`). The client code must be loaded lazily, never in the first-load bundle.
2. Define one public channel named `live` and one broadcast event `Pulse` with fields `seq` (number) and `sent_at_ms` (number). Public channels need no authorisation, so nothing here may add a cookie or a session.
3. A console command `live:pulse --rate=4 --seconds=300` broadcasts `Pulse` at the given rate for the given time.
4. `tools/loadtest/`: a Node script (`npm run loadtest -- --url <ws url> --key <app key> --clients 2000 --seconds 300`) that opens that many Pusher-protocol connections, subscribes each to `live`, and reports: connections opened, connections dropped, messages expected and received, and delivery latency p50, p95 and p99 from `sent_at_ms`. It ramps connections up gradually, exits non-zero when p95 is above 500 ms or drops are above 1%, and prints one JSON summary line at the end.
5. A Rust test asserts that the `Pulse` event broadcasts on `live` with exactly those two fields, using the framework's broadcast fake.
6. Run the proof locally: start Reverb and the app, run `live:pulse` and the load test with 2,000 clients for 300 seconds. If the machine's file-descriptor limit blocks 2,000, raise it for that shell only, and report the highest count that ran. Record the measured numbers in `docs/stack-proof.md` under "Local".

**Done when:** the Global Constraints checks pass, the load test runs to completion locally, and `docs/stack-proof.md` holds the local numbers and the exact commands.

---

### Task 3: Game data and copy

**Goal:** turn the joke bank into the typed data the game runs on. This task is editorial: pick the funniest lines that fit, and edit lightly for length.

**Source:** `content/jokes.json`. Use lines with `laugh` 4 or 5 and an empty `flag`. Read every category before choosing.

**Requirements**
1. `resources/data/types.json`: exactly 7 types with ids `gaslight`, `therapy`, `hot`, `self-esteem`, `nostalgia`, `group-chat`, `ambiguity`, each with a display name. `chart`: for each ordered pair where the attacker is strong, an entry with attacker, defender and a one-line roast reason. It must include: gaslight beats self-esteem, therapy beats gaslight, hot beats therapy, self-esteem beats hot, nostalgia beats self-esteem, group-chat beats nostalgia, ambiguity beats group-chat. Every type is strong against at least one type and weak against at least one.
2. `resources/data/flags.json`: exactly 24 red flags. Each has: `id` (kebab-case, unique, at most 24 characters, used in addresses), `label` (at most 40 characters), `type` (a type id; each type used by at least 2 flags), `adjective` (one word in capitals for monster names, such as LOVEBOMBING), and `archetype` (a monster name such as THE BREADCRUMBER) and `enemyMove` (an enemy move id).
3. `resources/data/moves.json`: `player`: at least 12 moves, each with `id`, `name` (capitals), `type`, `power` (0 to 40), `urge` (change to the visitor's text urge, -20 to +20), `log` (the battle line, at most 110 characters), and optional `selfDamage`. Include SLEEP and K. from the joke bank, several weak or backfiring moves, and the always-disabled BLOCK as its own entry with `disabled: true` and its line. `enemy`: at least 24 moves (one per flag), each with `id`, `name`, `type`, `urge` (5 to 25, how much it raises the urge), optional `heal`, and `log` with the placeholder `{monster}`.
4. `resources/data/copy.json`: copy grouped by slot, each slot a list of lines, with the minimum counts shown: `premise` (1, exactly the premise line), `reveal` (6), `combo` (10), `currencies` (4 names), `achievements` (12), `levelUp` (6), `slot` (8), `ticker` (12), `notifications` (10), `ads` (6), `cookieBoss.entrance` (3), `cookieBoss.toggles` (12), `cookieBoss.attacks` (6), `cookieBoss.reject` (4), `cookieBoss.defeat` (3), `twist` (4), `selfNames` (3, one to a round, such as YOU, BUT HYDRATED), `shed` (6), `countdown.prompt` (3), `countdown.reset` (8), `quotes` (8, each with `text` and a doubtful `attribution`; the first is the owner's quote "You will lose friends, you will lose lovers, you will lose comfort, but if in losing them you find yourself, you have gained more than kings." attributed to "Marcus Aurelius, probably. Unverified, like your ex's apology."), `undercut` (6, the first is "+0 XP. Wisdom is not a currency here."), `lose.draft` (3), `lose.reveal` (4, each must say plainly that nothing was sent), `share.win` (8, with placeholders `{monster}` and `{time}`), `share.lose` (6), `live.awake` (6, with `{count}`), `live.quiet` (6), `live.uup` (8), `system.loading` (6), `system.notFound` (3), `system.rateLimit` (3), `system.offline` (3), `system.privacy` (2), `slop.footer` (4), `slop.lines` (16, placeholders `{agents}`, `{tokens}`, `{human_messages}`, `{commits}`, `{tests}` allowed).
5. `resources/js/game/data.ts`: typed loaders that import the JSON and export typed, read-only values. No logic beyond typing.
6. `resources/js/game/data.test.ts`: validates all of the above: counts, unique ids, length limits, every reference resolves (flag to type and enemy move, chart to types), every type has a strength and a weakness, placeholders are from the allowed set, `lose.reveal` lines contain the word "sent", and no copy contains a banned term. Keep the banned list in the test: gendered pronouns as whole words (he, she, him, her, his, hers, boyfriend, girlfriend), and the franchise terms pokemon, pikachu, pokeball, digimon, nintendo.
7. Where the joke bank has too few good lines for a slot, write new ones in the same voice and say which in the report.

**Done when:** the Global Constraints checks pass and the data test passes.

---

### Task 4: Sprite generator in TypeScript, with golden vectors

**Goal:** draw a distinct, intentionally designed pixel monster from three flags, deterministically, in a format a second renderer can reproduce bit for bit.

**Requirements**
1. `resources/data/sprite.json` (shared by TypeScript and Rust): `version` (integer, start at 1); body templates, part variants and palettes as indexed-colour bitmaps (rows of palette indexes, 0 is transparent); and a pixel font: glyph bitmaps for A to Z, 0 to 9, space and the punctuation the copy uses, at one fixed cell size. Every bitmap in this file is original work drawn for this project.
2. The sprite is 32 by 32 pixels, at most 16 colours, built from: one body template, parts layered on fixed anchor points (for example eyes, mouth, top, back, held item), and a palette. The three flags decide which body, parts and palette are used, so a visitor can see their picks in the monster. A seeded random source adds small variation only.
3. Seed: `seedKey` is the three flag ids sorted alphabetically and joined with dots, for example `always-busy.keeps-hoodie.sends-k`. The random source is a small integer-only generator (32-bit operations only, no floating point) seeded from a hash of `seedKey` plus the data `version`. Document the exact algorithm in comments precisely enough to port.
4. `resources/js/sprite/`: `prng.ts`, `seed.ts` (parse and build `seedKey`, reject unknown or duplicate flags), `generate.ts` (`generateSprite(seedKey) -> { width, height, pixels: Uint8Array of palette indexes, palette: RGB triples }`), `name.ts` (`monsterName(seedKey) -> { name, level }` using the flags' adjective and archetype, level 1 to 99 from the seed), `shed.ts` (`shedSprite(seedKey, flagsRemaining)`: the same monster with the parts of shed flags removed, for the final-boss rounds), `draw.ts` (draw a sprite to a canvas at a whole-number scale with smoothing off, plus code-driven idle bob, attack lunge and hit flash offsets as pure functions of time), and `font.ts` (draw text with the pixel font).
5. All 2,024 combinations generate without error, and no two different seed keys give identical pixels.
6. Golden vectors: `tools/golden.mjs` (`npm run golden`) writes `tests/golden/sprites.json`: for 200 seed keys chosen by a fixed rule (document it), the SHA-256 of the pixel bytes followed by the palette bytes, plus `monsterName`. Commit the file. A unit test regenerates and compares, so any change to the generator or data without a version bump and a regenerated file fails.
7. A development-only page at `/debug/sprites` that shows 60 monsters at 6x scale with their names, so a person can judge the art. It must not be linked from the game and must not add to the first-load budget.
8. Unit tests: seed parsing, PRNG reference values, determinism, uniqueness across all combinations, shed removes exactly the shed flags' parts, font draws known glyphs.
9. Put real effort into the art direction: readable silhouettes, clear eyes, strong palettes, parts that look deliberate at 6x scale. Save a screenshot of `/debug/sprites` to `docs/sprites.png` using the browser test tooling, and look at it yourself before reporting.

**Done when:** the Global Constraints checks pass, `npm run golden` reproduces the committed file exactly, and `docs/sprites.png` exists.

---

### Task 5: Rust sprite renderer and share images

**Goal:** the server draws the same monsters and turns them into share images.

**Requirements**
1. `src/sprite/`: a Rust port of the generator that reads the same `resources/data/sprite.json` and `flags.json` (embedded at compile time), with the same seed parsing, random source, generation, naming and pixel font.
2. `tests/sprite_golden.rs`: for every entry in `tests/golden/sprites.json`, the Rust hash and name equal the stored values.
3. `src/card/`: compose a share image as an RGBA buffer and encode it as PNG: the sprite scaled by a whole number, the monster name, its three flag labels, one verdict line, and the credit "built by João · @jonaspauleta" with the site address from configuration. All text uses the pixel font. Two layouts: 1200 by 630 and 1080 by 1920. PNG encoding uses a pure-Rust crate.
4. Routes: `GET /card/{seedKey}/{outcome}.png` and `GET /story/{seedKey}/{outcome}.png`, where outcome is `win` or `lose` and an optional `t` query (seconds, clamped to 1 through 5999) feeds the verdict line. The verdict text comes from `copy.json` (`share.win`, `share.lose`), chosen by the seed. Unknown seed keys or outcomes return 404. Responses carry `content-type: image/png`, `cache-control: public, max-age=86400`, and no cookie. The header is one day and not immutable: raising the sprite data version changes the image at the same address, and every deployment purges the edge cache.
5. Tests: both routes return a valid PNG of the right size for a known seed; bad input returns 404; the same request twice returns identical bytes; the credit line is drawn (test the text layout function, not pixels).
6. A warm request renders in under 200 ms in release mode on this machine. Measure it and put the number in the report.

**Done when:** the Global Constraints checks pass, including the golden test.

---

### Task 6: Battle rules and the session state machine

**Goal:** the whole game as pure, replayable logic, with no rendering.

**Requirements** (all in `resources/js/game/`, tests first)
1. `chart.ts`: `effectiveness(attackerType, defenderType)` returns 2 when strong, 0.5 when the reverse pair is strong, otherwise 1.
2. `battle.ts`: fight state `{ enemyHp, enemyMaxHp, urge, turn, rngState, log }`. `playerMove(state, move, enemy)` and `enemyMove(state, enemy)` return new states and events (damage numbers, misses, heals, urge changes, log lines). Damage is integer maths from move power, effectiveness and a seeded roll. Urge is clamped to 0 through 100. The fight is won at `enemyHp <= 0` and lost at `urge >= 100`. BLOCK can never be used.
3. `moveset.ts`: the four moves offered each turn, drawn from the pool by the seed so that at least one is strong against the current opponent and one is weak or backfiring.
4. `session.ts`: a reducer `step(state, action) -> state` over these phases, in order: `picking` (choose three flags, or auto-pick after an idle timeout action), `reveal`, `ex-fight`, `cookie-boss` (entered once when the ex first falls to half health; the ex fight resumes afterwards with state intact), `twist`, `self-round` 1 to 3 (the opponent is the visitor's own monster; each win sheds one flag, in seed order, and the round's opponent has less health than the last), `countdown` (5 seconds; an `input` action resets it; a `tick` action advances it), `quote`, `result-win`; and from any fight phase `lose-draft`, `lose-reveal`, `result-lose` when the urge reaches 100. The state exposes `chaosLevel` 0 to 5 following the spec's session table (rising through the ex fight, then 5, 3, 1 across the self rounds, 0 from the countdown on).
5. Relief: winning any fight (the ex, or a self round) halves the urge, by integer division, as a visible event with its own log line, so the number the visitor sees is always the real one. The urge carries over otherwise.
6. Tuning targets, checked by tests that simulate 500 seeded sessions with a simple scripted player: an ex fight takes 8 to 14 player turns; a self round takes 3 to 4; a player who always picks the strongest move wins at least 95% of sessions overall and at least 90% against each of the seven monster types; a player who always picks the weakest loses at least 60%. To reach them, tune the constants and the `urge` values of player moves in `moves.json` (each stays within -20 to +20 and keeps its sign, so a move that backfires still backfires); do not change move names or log lines.
7. Everything is deterministic for a given seed key and action list. No timers, no `Date`, no `Math.random`: time and randomness arrive through actions and the seeded generator from Task 4.
8. Unit tests cover every type pairing, every phase transition, urge clamping, the relief on a win, the cookie-boss interruption and resume, flag shedding order, countdown reset, both endings, and the tuning targets.

**Done when:** the Global Constraints checks pass.

---

### Task 7: The game screen

**Goal:** a visitor can play a full, calm session on a phone, from picking flags to either ending. No chaos effects yet.

**Requirements**
1. Layout: the stage fills the top 60% of the viewport and the panel the bottom 40%, on any phone size in portrait. In landscape or on desktop, centre a phone-shaped column. This is an original layout: not a copy of any handheld game screen or messaging app.
2. Picker: the premise line and the 24 flag chips in a scrollable grid with touch targets of at least 44 px. Each pick snaps one part of the monster into the next free slot, in pick order. The third pick starts the reveal. Six seconds without input auto-picks. The chips can be tapped only once the fight code has arrived.
3. Reveal: the stage goes dark for a 700 ms hold, then the monster returns in its canonical form (the one its address and its share image show) with the name card: name and level. A part may sit in a different slot than it did in the picker, because canonical slots follow the sorted seed key. This is intended: the dark hold is the cut between the two.
4. Fight: the monster drawn on a canvas in the stage with idle, lunge and hit animations; in the panel, the enemy health bar, the TEXT URGE bar, the last two log lines, four move chips and the greyed BLOCK chip. The enemy answers after a 600 ms pause. All behaviour comes from the Task 6 reducer.
5. Cookie boss, twist, self rounds, countdown, quote and result phases each render a plain, complete version driven by the reducer, using copy from `copy.json`. The countdown shows a large PUT THE PHONE DOWN button and a visible 5-second ring; touching the screen resets it with a line from `countdown.reset`. The lose path shows the draft, a fake send of at most 3 seconds, then a line from `lose.reveal`.
6. Addresses: picking flags moves the address to `/m/{seedKey}` with the history API. Loading `/m/{seedKey}` directly opens on that monster's reveal. An unknown seed key shows the picker and a line from `system.notFound`. The server route for `/m/{seedKey}` renders the same page (link-preview tags come in Task 12).
7. Nothing is stored in the browser. A replay button returns to the picker.
8. Code-split so that only the picker and sprite generator are in the first load. Prefetch the fight code after first paint.
9. Text uses relative units and survives 200% zoom. Colour contrast in the panel meets WCAG AA.
10. Test hooks: when the address has `?test=1`, timers run through an injectable clock and `window.__game` exposes the reducer state and a `dispatch`, so browser tests can drive a session deterministically. The hook code must not be in the first-load bundle.
11. Browser tests: three taps from a cold load reach the reveal; a scripted session reaches `result-win`; another reaches `result-lose` and sees a line saying nothing was sent; the same seed key shows the same monster name on reload; the countdown resets on touch and completes after 5 seconds; a full session leaves cookies and all storage empty; the session completes with all network requests blocked after load.

**Done when:** the Global Constraints checks pass, including the budget and the new browser tests.

---

### Task 8: Chaos layers, the governor and sound

**Goal:** the mess. Every tap answers back, the layers stack with the chaos level, and the screen stays playable.

**Requirements** (in `resources/js/chaos/`)
1. `governor.ts`: one object every effect must ask before it runs. It allows at most 3 flashes in any rolling second, tracks frame time and drops particles first when a frame runs over 20 ms, and exposes counters (flashes in the last second, live particles, frames per second). Pure logic with an injected clock, fully unit tested, including 50 flash requests in one second yielding at most 3.
2. Level 1: damage number popups, coin pops, a shake under 150 ms and a hit stop of 20 to 50 ms on hits. Feedback begins within 100 ms of a tap. Level 2: a combo counter with lines from `combo` and the first worthless currency. Level 3: a three-reel slot spin on every fifth hit with results from `slot`, and a second currency. Level 4: fake notifications, fake ads and a ticker, using `notifications`, `ads` and `ticker`. Level 5: all of it at once, confetti on misses, and the combo counter in scientific notation. Achievements and level-up lines appear from level 2 up.
3. Every effect is confined to the stage. A browser test samples each chaos level and asserts that no effect element's bounding box enters the bottom 40%.
4. The effects follow the reducer's `chaosLevel`, so they fade across the self rounds and stop at the countdown.
5. Reduced motion: when the device asks for it, or the visitor turns on the visible CALM toggle, shakes, spins and bursts become opacity changes. Number popups stay. Browser tests cover both.
6. Sound: short synthesised effects with the Web Audio API, no audio files. Sound starts only after the first tap. A mute button is always visible. Sound stops at the countdown.
7. Vibration only where supported, and never required.
8. `#debug` in the address loads a small panel showing frames per second, flashes per second, particles and the chaos level. It is code-split and adds nothing to any other bundle.
9. Unit tests for the governor and for the mapping from chaos level to active layers. Browser tests for the overlay rule, the flash cap (fire 50 effects in a second through the test hook and count flashes), CALM, and mute.

**Done when:** the Global Constraints checks pass.

---

### Task 9: The cookie boss and the endings, finished

**Goal:** the three set pieces at full strength.

**Requirements**
1. Cookie boss: a consent banner slides over the stage (never the panel) with its own health bar and an entrance line. It shows a scrolling list of absurd toggles from `cookieBoss.toggles`, all switched on. Its attacks use `cookieBoss.attacks`. The reject button moves away from the thumb, staying inside the stage, and is caught on the seventh tap; each escape shows a line from `cookieBoss.reject`. Defeat shows a line from `cookieBoss.defeat`, then "This banner sets zero cookies. It just likes the drama." The ex waits visibly in a corner throughout.
2. Twist: the ex falls, a beat of silence, then the twist lines, and the visitor's own monster walks in. It is drawn with `shedSprite`, so each self round shows one flag's parts gone, and it is named from `selfNames`.
3. Countdown, quote and undercut: after the countdown completes, the screen is black and silent, a quote from `quotes` (the owner's quote on the first play of a page load) shows alone with its attribution, and 2 seconds later a line from `undercut`.
4. Result screens for win and lose: the monster, the verdict line, the time played, a replay button labelled "new red flags, same you", a "Build your friend's ex" button, and the credit line "built by João · @jonaspauleta" linking to the two profiles. The sharing controls themselves come in Task 12.
5. "Build your friend's ex": opens the picker in friend mode; three picks produce a link to `/m/{seedKey}?from=friend`, and opening such a link shows "Someone built your ex. Beat it." before the reveal.
6. Optional name: one optional text field on the reveal screen, at most 16 characters, shown on the name card for this page load only. It is kept in memory, never placed in the address and never sent anywhere. A browser test types a name, plays a session, and asserts the name appears in no request URL or body.
7. A quiet line on the lose result and in the footer: "If tonight is actually rough, talk to a person." linking to https://findahelpline.com.
8. Browser tests: the reject button is caught on the seventh tap and never leaves the stage; the twist monster loses parts each round; the quote appears only after 5 untouched seconds; the lose path states that nothing was sent within 3 seconds; friend links work; the name never leaves the browser.

**Done when:** the Global Constraints checks pass.

---

### Task 10: The live layer

**Goal:** strangers can see each other being weak at the same time, and it never breaks the game.

**Requirements**
1. Presence count without identity: each open page holds a random id in memory and sends `POST /api/live/beat` every 30 seconds. The server keeps per-minute counters in the cache and estimates "awake now" from the last full minute. No cookie, no stored id, no IP kept beyond rate limiting.
2. `GET /api/live/state` returns the awake count, the count of urges resisted today (incremented by `POST /api/live/resisted` when a session ends in a win, at most once per page load), and the state of the visitor's 2am boss, if any.
3. The "U UP?" boss: a visitor's band is their current UTC offset in minutes. A band's boss exists only while that band's local time is 02:00 to 02:59. The server computes this from the offset and its own clock, and rejects offsets that are not real (multiples of 15 minutes between -12:00 and +14:00). Boss health is created on the first hit and scales with the band's awake count (document the formula). `POST /api/live/uup/{offset}/hits` takes a batched hit count, capped per request and rate limited per client. Health and hit totals are broadcast on the public channel `uup.{offset}` at most once a second per band, and only when they have changed: managed Reverb is billed by connections and by messages per day. The limit is a cost guard and is best effort: the server stamps the band before each send and skips a change that arrives within a second of the stamp. A send that fails or times out is dropped and never blocks later sends, and a rare extra message after a failure or a lost cache is acceptable, because hit responses and the 10-second poll already carry the truth.
4. Echoes: the server keeps a rolling record of anonymous hit batches (time within the hour, count) per band. When fewer than 5 people are present, the client replays echoes from an earlier night as translucent hits, labelled honestly, for example "3 awake, 41 echoes from last night". No number shown to visitors is invented.
5. Client (`resources/js/live/`, lazily loaded, never in the first load): batches taps every 250 ms; opens a socket with Echo only when the visitor enters the boss fight and closes it on leaving, so the live strip costs no connection; falls back to polling `state` every 10 seconds when the socket fails, is refused because the cluster is full, or is not configured at all; shows a line from `system.offline` when polling fails too; never blocks or delays the single-player game.
6. In the game: a small live strip in the stage shows the awake line (`live.awake` or, under 5, `live.quiet`). During the 2am hour the result screen offers the boss fight; outside it, a line says where the boss is now and a countdown to the visitor's own 2am.
7. Rate limits return 429 with a line from `system.rateLimit`.
8. Pure functions with unit tests: `is2am(offsetMinutes, utcNow)` across 24 simulated hours for every real offset including +5:30 and +5:45; offset validation; the awake estimate; the health formula. Rust feature tests for each endpoint, including limits and bad offsets, with a controllable clock. A browser test with the timezone set so local time is 02:30 sees the boss, and with a daylight-saving timezone on a changeover date sees the right hour. A browser test with the live endpoints blocked completes a full session.
9. All shared state goes through the cache abstraction so it works with the memory store locally and Valkey in production. Counters use atomic increments.

**Done when:** the Global Constraints checks pass.

---

### Task 11: The /slop page

**Goal:** the loudest joke for developers, with real numbers only.

**Requirements**
1. `GET /slop` renders an Inertia page. Its data comes from `slop/ledger.json`, read at compile time or at boot, plus build facts gathered by `tools/slop-stats.mjs` into `slop/build.json` (commit count, test counts by kind, first-load bytes from the budget tool, lines of Rust and TypeScript).
2. Sections, in order: the origin story, told straight ("A bored developer had not used all of his Claude Code credits by the end of the week. He had some to spare. So here we are, building slop."); the receipts (agents, tokens, tool calls, commits, tests, human messages) with lines from `slop.lines` filled in; "The complete human contribution", every message in `ledger.human_messages.messages`, word for word, in order, numbered; "How it was made", a short technical note that reads its numbers from `slop/build.json` and `docs/stack-proof.md` facts copied into `slop/build.json`; and a note that the monsters, names and art are original and that nothing here is legal advice.
3. Every number on the page comes from those two files. A test fails if the page shows a number that is in neither.
4. The picker, the result screen and the error page show a line from `slop.footer` that links to `/slop`. The screens of the fight leave it out.
5. The page is static in feel, loads without the game code, and sets no cookie.
6. Tests: a Rust feature test that `/slop` returns 200 with the origin story and the first and last human message; a unit test of the placeholder filling; a browser test that the receipts match the JSON.

**Done when:** the Global Constraints checks pass.

---

### Task 12: Sharing and link previews

**Goal:** the result travels, including inside the Instagram and X browsers.

**Requirements**
1. Server-rendered tags in the HTML head for `/`, `/m/{seedKey}` and `/slop`: title, description, canonical address, and Open Graph and X card tags. For `/m/{seedKey}` the title names the monster and the image is its `/card/{seedKey}/win.png` at 1200 by 630, with width, height and alt text. For `/` use a fixed default seed. Feature tests assert the tags are in the raw HTML.
2. Result screen sharing: show the story image (`/story/...`) as an ordinary `img` so a long press can save it. Below it: a share button shown only when `navigator.canShare` accepts the payload, a copy-link button, and the hint "Hold the image to save". When the page detects an in-app browser by user agent, also show "Open in your browser" with the plain address.
3. Optional name on the image: when the visitor typed a name and ticks "put the name on it", draw the name onto a canvas copy of the story image in the browser and show that copy instead. The server never sees the name.
4. Share text comes from `share.win` or `share.lose` with placeholders filled, plus the address.
5. `robots.txt` allows all crawlers. A plain 404 page uses `system.notFound`.
6. Browser tests: the result screen shows a loaded image from `/story/`; the share button is hidden when `canShare` is missing and shown when stubbed; the named image is produced without any request containing the name; an in-app user agent shows the "Open in your browser" hint.

**Done when:** the Global Constraints checks pass.

---

### Task 13: Performance, accessibility and the README

**Goal:** the last pass before staging.

**Requirements**
1. Add Lighthouse CI for the mobile profile against the local release build. Performance must score 90 or more and accessibility 95 or more on `/`. Fix what it finds. Wire it into `npm run lighthouse` and CI.
2. Check every interactive element for a visible focus style, an accessible name and a 44 px target. Check the game with a screen reader's accessibility tree in a browser test: the log is a polite live region and the bars expose their values.
3. Confirm the budget, and that the fight, chaos, cookie boss, live and debug chunks are not in the first load. Record the sizes in `slop/build.json` through the stats tool.
4. Run the whole browser suite 3 times in a row to catch flaky tests, and fix any.
5. Write the final README: what this is in two sentences, a screenshot of the game and of the sprite sheet, how it works in five minutes (the session, the two renderers and the golden test, the governor, the live layer, zero storage), how to run and test it, and the measured numbers. Plain, short and honest. Link to `/slop`.
6. Remove anything unused: dead code, stock skeleton leftovers, unused dependencies.

**Done when:** the Global Constraints checks pass, plus `npm run lighthouse`.

---

### Task 14: Engineering and agent harness

**Runs right after Task 1.** The joke is slop. The engineering is not. This task makes the repository's harness something a senior Laravel developer would hold up as an example.

**Requirements**
1. **One command:** `npm run verify` runs every check in the Global Constraints in a sensible order (formatting, lint, types, unit tests, Rust tests, build, budget, release build, browser tests), prints a clear heading per step, stops at the first failure with that step's name, and ends with a one-line summary. Implement it as `tools/verify.mjs` with a usage comment and a `--skip-e2e` flag. Any logic it holds gets a unit test.
2. **CI:** rewrite `.github/workflows/ci.yml` so it runs the same steps as `npm run verify`, split into jobs that can run in parallel where that saves time. Use: `permissions: contents: read`; a concurrency group that cancels superseded runs; cargo and npm caching; every third-party action pinned to a full commit hash with the version in a comment; a timeout on every job; and the Playwright report uploaded as an artefact on failure. It runs on pushes to `main` and on pull requests, plus manual dispatch. No secrets are needed.
3. **Dependency updates:** `.github/dependabot.yml` for cargo, npm and GitHub Actions, weekly, grouped so minor and patch updates arrive as one pull request per ecosystem.
4. **Git hooks without a dependency:** `.githooks/pre-commit` runs the fast checks (formatting and lint) and `.githooks/pre-push` runs `npm run verify -- --skip-e2e`. An npm `prepare` script points `core.hooksPath` at `.githooks` and does nothing outside a git checkout. Document how to bypass a hook once.
5. **AGENTS.md:** rewrite it for this project. It says what the project is in two sentences, lists the real commands (`npm run verify` first), gives the directory map, states the rules an agent must not break (zero storage, no database, the content rules, the framework-docs rule, the craft rules), and defines "done" as verify passing plus a clean self-review. Keep it under 120 lines. Keep `CLAUDE.md` as the one-line import. Under `.agents/skills/`, keep only the generated skills that still apply to this codebase and delete the rest (for example authentication and database skills, now that neither exists).
6. **Decision records:** `docs/decisions/` with one short file per decision (context, decision, consequences, at most 40 lines each) and an index: zero storage and no database; one seed and two renderers checked by golden vectors; plain TypeScript and canvas instead of WebAssembly or WebGL; a live layer with no identity and no scheduler; the 150 KB first-load budget; the originality rules for the genre. Take the facts from `docs/spec.md` and `docs/plan.md`. State plainly where a decision is not built yet.
7. **`harness/`:** the controller has placed the raw material in `harness/workflows/` (the orchestration scripts actually used) and `harness/prompts/` (the review prompt templates). Organise it and write `harness/README.md`: how the project was made, in order (research sweeps with claim checking, a four-angle design panel with judges, a writers' room with two judges per line, the spec, the plan, then one task at a time: implement, independent review, fix, re-review), which model did which kind of work and why (take the table from `harness/routing.md`, also supplied), and how to read the scripts. Do not change what the scripts do. You may add a header comment to each saying what it was used for. Add `harness/build-log.md` with a "Tasks" table that the controller will fill in; give it the columns task, implementer, review rounds, findings fixed, and notes.
8. **Repository hygiene:** an `.editorconfig` that matches the formatters; a short `CONTRIBUTING.md` (how to run, the definition of done, the content rules); a pull-request template with the verify checklist; and a check that `LICENSE.md` is the MIT licence in the owner's name ("João Santos"), fixing it if it is stock text. Remove anything in the repository that is stock skeleton content with no job in this project, and list what you removed in the report.
9. Everything in this task follows the Harness craft rules: nothing here is decoration.

**Done when:** `npm run verify` passes, `git commit` in a scratch clone triggers the pre-commit hook, and the workflow file passes `actionlint` if it is available through `npx` (say so in the report if it is not).
