# DON'T TEXT THEM — product and build spec

> This is the design as approved on 2026-12-11, before the build, kept as it was. It is history: the code differs in
> places, and [docs/shipped.md](shipped.md) says where.

Status: draft for owner approval, written 2026-12-11. Nothing here is built yet.

## 1. What it is

One web page, in English: **"Your ex is a pixel monster. Beat it before you text it."**

The visitor taps three red flags. The page draws their ex as a pixel monster and starts a turn-based fight. Every tap sets off worthless rewards. A cookie banner becomes a boss. After the ex goes down, the real final boss walks out: the visitor, built from the same three red flags. The noise fades as they shed each flag. The last move is to put the phone down.

Two audiences, one page:

- **Everyone:** laughs within 5 seconds, plays for about 3 minutes, posts the result.
- **Developers:** see a public repo with a very high craft bar, a page that proudly calls itself AI slop, and real receipts to prove it.

## 2. Decisions already made with the owner

| Topic | Decision |
|---|---|
| Language | English |
| Where it is posted | The owner's personal Instagram and X |
| Star of the joke | The visitor |
| Tone | No polish, savage, crude is fine, deadpan. Jokes aim at behaviours, at the visitor, at the game and at the absurd. Never at people for who they are |
| Feel | Maximum mess and maximum feedback on every tap, as a parody of overstimulating apps |
| Message | The final boss is you. You beat yourself again and again and get a little better each time |
| Genre | Resembles the classic handheld pixel monster-battle genre. Fully original creatures, names, art, layout, fonts and sounds |
| Monsters | Red-flag archetypes of any gender |
| Ex's name | Optional. Never required, never leaves the phone |
| Photo upload | Not in version one |
| Credit | "built by João · @jonaspauleta" on the game and on every share image |
| Code | Public GitHub repo, opened on launch day. Laravel-grade readability |
| AI slop | The page admits it was researched, designed and built by AI agents, with real numbers. It tells the true origin: leftover Claude Code credits at the end of the week |
| Format | A game in the browser that parodies gamification: every reward is worthless on purpose |
| Human messages | The owner approved publishing his messages from the planning chat, word for word, on `/slop` |
| Stack | Laravel Rust on Laravel Cloud if the stack proof passes (section 9). Laravel PHP next, Cloudflare last |
| Cost | Running cost is not a limit. No paid AI call per visitor |
| Unattended build stops at | A private GitHub repo and a small Laravel Cloud staging environment. Nothing public |

## 3. The session, minute by minute

Target length: about 3 minutes. Chaos level (section 6) is shown in brackets.

1. **0:00 Landing [0].** Black screen, one line: the premise. Below it, 24 red-flag chips. No instructions, no login, no consent wall.
2. **0:05 Pick three [1].** Each tap gives one coin pop and a short shake, and one body part of the monster snaps into place. If the visitor does nothing for 6 seconds, the page picks for them.
3. **0:12 Reveal [1].** A 700 ms freeze with the sound cut. Then the monster's name card: "THE LOVEBOMBING SITUATIONSHIP, Lv. 27".
4. **0:15 Fight the ex [1 to 4].** Turn-based. Chaos layers switch on one at a time.
5. **About 1:15 Cookie boss [4].** A consent banner slides over the top of the screen, grows a health bar and interrupts the fight. The ex waits in a corner.
6. **About 1:45 Back to the ex [5].** Every layer at once. The ex drops to 0 HP.
7. **About 2:00 The twist [5].** "Your ex is defeated. A new challenger appears. It has your profile picture." The new monster is drawn from the same three flags. "Those were yours."
8. **2:05 Three short rounds against yourself [5, 3, 1].** Each round is 3 or 4 turns. Each win sheds one red flag, removes one part of the monster and switches off chaos layers. The opponent's name improves each round ("YOU, BUT HYDRATED").
9. **About 2:40 Put the phone down [0].** One large button and a visible 5-second countdown. Touching the screen resets the countdown with a dry remark. This is loud and obvious on purpose: a hidden version looks like a frozen page.
10. **Silence.** The quote alone on black, signed with a doubtful attribution. Two seconds later the undercut: "+0 XP. Wisdom is not a currency here."
11. **Result.** The share image, a replay button ("new red flags, same you") and "Build your friend's ex".

**Losing.** The visitor has a TEXT URGE meter. At 100 the game drafts "hey stranger", fakes the send for at most 3 seconds, then says clearly that nothing was sent and that this page cannot send messages. The lose share image follows.

## 4. Game rules

- **Two bars only:** the opponent's HP, and the visitor's TEXT URGE (0 to 100). Opponent moves raise the urge. Some visitor moves lower it.
- **Moves:** four active moves per fight, drawn from a pool, shown as chips in the bottom panel. A fifth chip, BLOCK, always looks greyed out and says "You're not ready." when pressed. In the last scene its place is taken by PUT THE PHONE DOWN.
- **Types:** seven red-flag types with a type chart that is funny as one screenshot. First draft: Gaslight beats Self-Esteem, Therapy beats Gaslight, Hot beats Therapy, Self-Esteem beats Hot, Nostalgia beats Self-Esteem, Group Chat beats Nostalgia, Ambiguity beats Group Chat. The chart is data, not code.
- **Opponent behaviour:** a 600 ms pause, then one deadpan log line per move.
- **Readability rule:** the game never lies about the visitor's own numbers. A monster that rewrites the health bar reads as a bug.
- **Deterministic:** the same three flags always give the same monster, name and opening. Fights use a seeded random source so tests can replay them.
- **All rules are pure functions** with no rendering inside them, so every rule has a unit test.

## 5. Monsters drawn by code

- No image files for monsters and no AI model. A generator builds a 32 by 32 indexed-colour sprite from a body template, parts chosen by the three flags, and a palette.
- 24 chips on screen give 2,024 possible monsters.
- Name: "THE {adjective from one flag} {archetype from another}", plus a level.
- The seed is the sorted flag ids plus a generator version number. Changing the generator means raising the version.
- **Two renderers, identical pixels:** JavaScript draws the sprite in the browser. Rust draws the same sprite on the server for share images. A golden test compares the pixel hash from both for 200 seeds and fails the build on any difference. Part tables and palettes live in one shared data file that both read.
- Animation is code only: idle bob, attack lunge, hit flash. It pauses when the tab is hidden.
- Sprites are scaled by whole numbers with smoothing off.
- The browser side is plain JavaScript on a 2D canvas. No WebAssembly and no WebGL in the main game, because in-app browsers are unreliable with both.

## 6. The mess, and the rules that keep it playable

Chaos levels, switched on in order:

| Level | Adds |
|---|---|
| 0 | Nothing. Calm |
| 1 | Damage numbers, coin pops, short shake (under 150 ms), hit stop (20 to 50 ms) |
| 2 | Combo counter and a first worthless currency |
| 3 | Slot spin on every fifth hit, a second currency nobody asked for |
| 4 | Fake notifications, fake ads for "Closure Pro", a news ticker |
| 5 | Everything at once, confetti on misses, combo counter in scientific notation |

Hard rules:

- **The bottom 40% of the screen** holds the bars and the move chips and is never covered. All chaos lives in the top 60%.
- **Feedback on a tap starts within 100 ms** (number, flash and sound together).
- **Flash cap:** one global governor allows at most 3 flashes per second, always. The cap is a budget, not a claim of formal compliance.
- **Reduced motion:** when the device asks for it, shake, spins and bursts become opacity changes. A visible CALM toggle does the same for anyone.
- **Sound** starts only after the first tap. A mute button is always visible.
- **Vibration** is optional decoration. Nothing depends on it.
- **Frame guard:** if a frame takes too long, the governor drops particles first.
- A hidden `#debug` panel shows frames per second, flashes per second, particle count and the chaos level. It loads only when asked for.

## 7. The cookie boss

- A consent banner with its own health bar. Its toggles and partner counts are absurd. Its reject button runs from the thumb and is caught after 7 taps.
- The punchline is true: **the banner sets zero cookies.** "This banner sets zero cookies. It just likes the drama." It says nothing about the site, because the hosting edge may set a bot-check cookie the app does not control.
- This is backed by a test (section 10).

## 8. Sharing

- **Two server-rendered images per result,** from the seed and the outcome: 1200 by 630 for link previews and 1080 by 1920 for stories. Each shows the monster, its name and flags, one verdict line, and "built by João · @jonaspauleta" with the short address.
- Images are cached by address and served as ordinary image tags, so a long press can save them. Saving inside the Instagram and X browsers is **not confirmed by research** and needs a real-phone test (section 12).
- A share button appears only where the browser supports sharing. Otherwise the page says "Hold the image to save" and offers "Open in browser".
- Link-preview tags are in the server-rendered HTML.
- **Optional name:** if the visitor typed one and ticks the box, the browser draws the name onto its own copy of the image. The name is never sent to the server.
- **"Build your friend's ex":** pick three flags for a friend and send a link that opens on that monster.
- All state is in the address. The page stores nothing.

## 9. Live layer

The single-player game never depends on the server after it loads. The live layer is a bonus on top.

- **Counter:** "1,204 people are awake and not texting." A public broadcast channel and a shared counter.
- **"U UP?" world boss:** spawns for each time zone while its local time is 02:00 to 02:59, including the half-hour and 45-minute zones. Everyone in that hour hits one shared health pool. Taps are batched every 250 ms and the pool is broadcast 4 times a second. Health scales with the number of people present.
- **Quiet hours:** with fewer than 5 people, the copy says so ("Online now: 1. This is not a leaderboard. It is a wellness check."). Earlier real hits replay as "echoes" with honest labels. No invented numbers anywhere.
- **Failure:** if the live connection fails, the page polls every 10 seconds. If that fails too: "U UP? is sleeping. Respect."
- **Abuse:** rate limits with a joke message. No names, no chat, no free text between visitors, so there is nothing to moderate.

### Stack proof (first build step, pass or fail)

Laravel Rust is a first beta (0.1, released 2026-12-01) and may break before 1.0. Before any feature work:

1. A new Laravel Rust app builds and deploys to Laravel Cloud staging inside the 15-minute build limit, and `/up` answers.
2. One public channel delivers 4 broadcasts a second to 2,000 simulated visitors for 5 minutes, with 95% of messages arriving within 500 ms and under 1% dropped connections. If the plan's connection limit is lower, record the limit and test at it.
3. A server-rendered image returns in under 200 ms when warm.
4. A scheduled task runs on exactly one instance.

Pass: stay on Laravel Rust, pin the version, commit the lock file. Fail: repeat on Laravel PHP. Fail again: Cloudflare. The measured numbers go in the README either way.

Known from the docs: real-time goes through Reverb and the Pusher protocol with Laravel Echo. A raw WebSocket route is not documented, so the design does not use one. Shared state needs a shared cache, not memory.

## 10. Privacy and safety

- **Zero storage:** no cookies, no local storage, no IndexedDB. A browser test plays a full fight and asserts all three are empty and no response sets a cookie.
- Visitor counts are aggregate and server-side. No third-party trackers.
- **The fake send** must never read as real: at most 3 seconds, then a clear line that nothing was sent.
- **Late-night visitors:** the stakes stay obviously fake and the jokes never attack the visitor's worth. The lose screen and the footer carry one quiet line and a link to a helpline directory. The link is chosen and checked during the build.
- **Content rules** for all copy: behaviours only, no gendered pronouns for exes, no jokes about bodies or identity, no real people, no real brands. One exception: `/slop` names the tools that were really used, because that page is a factual account.
- **Genre safety list.** Use freely: turn-based fights, health bars, a type chart, four moves, original pixel sprites. Avoid: any name, creature, item, slogan, font, sound or screen layout from an existing game; any capture or throwing mechanic; creature-name puns in the title, domain or share images; the look of any real messaging app. This is research, not legal advice.

## 11. The /slop page

The loudest joke for developers, and it has to be true.

- **The whole story, told straight:** a bored developer had not used all of his Claude Code credits by the end of the week. He had some to spare. So here we are, building slop. This opens the page.
- **Receipts** read from `slop/ledger.json`, which the build keeps current: agents, tokens, tool calls, tests, commits, human messages. Planning alone used 85 agents, 4,383,250 tokens and 1,033 tool calls.
- **"The complete human contribution":** every message the owner typed in the planning chat, word for word (approved 2026-12-11).
- **How it was made:** a short technical note with measured numbers only: bytes shipped, time to first tap, broadcasts per second in the proof, the golden pixel test.
- Footer on the picker, the result screen, `/slop` and the 404 page: "100% AI slop. Hand-prompted by João." The screens of the fight leave it out: their controls need the room.
- No claim the page cannot back up.

## 12. Craft bar

The code is public, so it is part of the product.

- Rust: formatter check, linter with warnings as errors, tests.
- TypeScript: strict mode, linter with zero warnings, unit tests.
- Browser tests on a phone-sized screen for the whole session, both endings.
- Budgets checked in CI: first load at most 150 KB of compressed script and styles, no image files for sprites, mobile performance score of 90 or more.
- Small files, plain names, one job per module, game data separate from game code.
- Every chunk of work is reviewed by an independent reviewer before it merges.
- A README that explains the whole project in five minutes.
- Text uses relative sizes and zooms. Touch targets are at least 44 px.

## 13. Acceptance checks

1. The premise line is visible in the server-rendered HTML, with no script needed.
2. Three taps from a cold load reach a monster reveal.
3. The same three flags give the same monster and name on every load.
4. JavaScript and Rust sprite hashes match for 200 seeds.
5. Every type matchup and every move has a unit test.
6. A scripted fight reaches the win ending, and another reaches the lose ending.
7. The bottom 40% of the screen has no overlay at any chaos level.
8. Fifty effects fired in one second produce at most 3 flashes.
9. Reduced motion and CALM remove shake and spins.
10. After a full session, cookies, local storage and IndexedDB are empty.
11. The countdown completes after 5 seconds without touch and resets on touch.
12. Both share images render for a seed and carry the credit line.
13. The page plays end to end with the live connection blocked.
14. The 2am boss spawns for the right time zones across 24 simulated hours, including a daylight-saving change.
15. A typed name never appears in any network request.
16. `/slop` shows numbers that match `slop/ledger.json`.
17. Formatter, linters, tests and budgets all pass in CI.
18. The staging address serves the game over HTTPS.

## 14. Build plan

Each step is marked hard, routine or mechanical. Hard means a wrong choice forces rework elsewhere.

| # | Step | Kind |
|---|---|---|
| 1 | Private repo, project skeleton, CI with all checks failing closed | routine |
| 2 | Stack proof on Laravel Cloud staging (section 9) | hard |
| 3 | Pick the final 24 flags, monster names, moves, type chart and copy from `content/jokes.json` | routine |
| 4 | Sprite generator format, shared data file, JavaScript renderer, golden vectors | hard |
| 5 | Rust renderer and share images, checked by the golden test | routine |
| 6 | Battle rules as pure functions, tests first | routine |
| 7 | Game screen: layout, chips, bars, log | routine |
| 8 | Chaos layers and the governor | routine |
| 9 | Cookie boss | routine |
| 10 | Final-boss loop, countdown and endings | routine |
| 11 | Live layer: counter, 2am boss, echoes, fallbacks | hard |
| 12 | Share flow, link previews, in-app browser fallbacks | routine |
| 13 | `/slop` page and the ledger | routine |
| 14 | Performance, accessibility and budget pass | routine |
| 15 | Deploy to staging and run the browser tests against it | mechanical |
| 16 | Final independent review, README, handoff report | routine |

## 15. Where the unattended build stops

Done alone: everything above, in `~/Code/dont-text-them`, pushed to a **private** GitHub repo, deployed to a Laravel Cloud **staging** environment at the smallest size. Laravel Cloud bills the owner for those resources.

Left for the owner:

- Play it on a real iPhone and a real Android phone, opened from an Instagram story link and from an X post. Check sound, the share images and saving an image.
- Done on 2026-12-11: the owner bought `donttextthem.lol` and attached it to the staging environment. Search engines are told not to index it until launch.
- Make the repo public, allow indexing, post.

## 16. Open items

- **Saving an image inside the Instagram and X browsers** is unverified. Only a real phone settles it.
- **The owner's quote** ("You will lose friends...") is widely credited to Marcus Aurelius. The source is unverified, so the page signs it "Marcus Aurelius, probably".
- **One of the owner's messages names an existing game franchise.** It is planned to be shown as typed on `/slop`. The owner can ask for that word to be blanked.
- **The helpline link** is not chosen yet.
- **Laravel Rust** research came from the official docs and blog on 2026-12-11. Check every API against the pinned version while building.
- Research found no benchmark for many animated sprites on a mid-range phone. The frame guard and a real-phone test cover this.

## 17. Not in version one

Accounts, saved progress, leaderboards, photo upload, camera, device motion, collecting or capturing monsters, an overworld, text shared between visitors, AI-written text at runtime, a shop, music tracks, translation, WebGPU effects.

## Source material

- `content/jokes.json`: 554 judged lines in 12 categories. 319 scored 4 or 5 for laughs with no rule flag.
- `docs/research/`: the three research and design runs, with a checker's verdict on each claim.
