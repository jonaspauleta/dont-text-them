# 0004. A live layer with no identity and no scheduler

Status: accepted and built: the server side is `src/live/` and `src/http/handlers/live/`, the page's side is
`resources/js/live/`. Tests: `tests/live_*.rs` and `tests/uup_*.rs`, the unit tests beside the client, and
`e2e/live.spec.ts`. The transport passed a local proof (`docs/stack-proof.md`); staging has run on a managed Reverb
cluster and a Valkey cache since 2026-12-11, where a browser at its own 2am fought the boss over the socket. The
automated tests still use a fake server and the polling path.

## Context

Strangers can see each other being weak at the same moment: a count of people awake, and a shared "U UP?" boss during
the local hours of 02:00 to 02:59. This must not break the zero-storage rule (0001), and the single-player game must work
without it. Production is one Laravel Cloud instance that may sleep, a cache that may be memory today and Valkey later,
and managed Reverb that may not be attached at all.

## Decision

- Presence has no identity. Each open page holds a random id in memory only and sends a beat every 30 seconds, timed
  from when each beat starts. The page starts beating once the fight's code has arrived, while the visitor is still on
  the picker, so the live code stays out of the first load and never competes with it. The server counts a page once a
  minute under a SHA-256 digest of the application key, the minute and the id, so the id itself is never kept and a page
  cannot be followed from one minute to the next. It keeps per-minute counters in the cache with atomic increments and
  estimates "awake now" from the last full minute alone. Page ids come from the client, so one address adds at most 4
  pages to a minute's count, counted under the same kind of digest of the address. No cookie, no stored id, and no
  address kept beyond rate limiting.
- The boss has no scheduler. A visitor's band is their UTC offset in minutes, and the server decides from that offset and
  its own clock whether the band is inside its 02:00 hour. Offsets that are not real (a multiple of 15 minutes from -12:00
  to +14:00) are rejected. The page works out the same hour from the device's clock and time zone to offer the fight
  and count down to it; the server stays the judge, and answers 404 to hits outside the hour.
- Health is set once, by the first hit of the band's night: **400 hit points, plus 40 for each other person awake in the
  band, and never more than 4,000** (`src/live/boss.rs`). The awake count includes pages still on the flag picker and
  people who never join the fight, so the boss must stay beatable by the few who do: one visitor tapping four times a
  second brings down a boss sized for 40 awake in about 8 minutes, and the largest boss in under 17, well inside the
  hour it lives. Later arrivals make it fall faster, never grow it.
- Hits are batched by the client every 250 ms, capped at 20 a batch, and limited to 480 batches a minute for each page,
  the id its beats carry. Page ids come from the client, so an address also has a ceiling of 2,400 batches a minute, five
  pages tapping flat out, which leaves room for a few visitors behind one carrier address. One
  atomic increment takes each batch, and a batch lands only what the boss had left before it, so batches that finish
  the boss together never overshoot it, and the echoes hold only hits that landed.
- The boss is broadcast on the public channel `uup.{offset}` at most about once a second per band, and only when it
  has changed. This is a guard on Reverb's bill, not a rule the fight depends on, so it is kept best effort. Before each
  send the server stamps the band with the time and the hits it sends, and it skips a change that arrives within a second
  of that stamp or carries the same hits. A skipped change is not sent later on its own: it goes out with the band's next
  change. A cache lock per band lets one sender decide at a time, and a change that finds the band held is skipped too.
  A send gives up after 3 seconds, well inside its 5-second lock. A send that fails, is refused or times out is dropped:
  the stamp it left still spaces the next change, and nothing waits on it or silences the band. Reverb may still publish
  a send that timed out after the next one, and a lost cache forgets the stamp, so a rare extra message, or two messages
  closer than a second, can happen after a failure or a lost cache. Hit responses and the 10-second poll carry the truth
  either way, and the page drops a boss older than the one it shows.
- Each boss carries its generation: when the server first saw it, in milliseconds. The page takes the boss from its
  socket, its hit responses and its polls, and drops any of the same generation that has fewer hits than the one it
  shows, so a slow answer never brings a beaten boss back. A later generation always replaces it: the next night's
  boss, or a fresh one after the cache was lost.
- With fewer than 5 people present the page says so and replays anonymous "echoes" of the night before: the count of
  hits in each 10 seconds of the band's hour, kept for two days. They are drawn faint and labelled as what they are.
- A won session counts one urge resisted. The page sends its id with its first win and no report after that in the same
  page load, the server counts each id at most once per UTC day under the same kind of digest presence uses, and an
  address may report 5 wins an hour.
- No names, no chat and no free text between visitors, so there is nothing to moderate.
- The socket opens only on the boss fight and closes on leaving it. Every fight in a page load shares one Echo connection
  (each client Pusher makes stays in memory), which each fight takes its own channel and callbacks off when it leaves, and
  the last one to leave closes it. The socket counts as live once its channel is subscribed, and fails if that takes more
  than 5 seconds from the fight's start, import included. The fight asks for the state every 10 seconds whatever
  the socket does, because the socket carries only the boss and not who is awake or the echoes. If the socket fails, is
  refused or is not configured, that poll is all the fight hears, and if it fails too the fight says so in a line from
  `system.offline`. Pusher's habit of remembering the last transport in localStorage is pointed at the page's memory.
- Without Reverb there are no `REVERB_*` variables: the server swaps a `reverb` broadcaster with no key for `discard`,
  so broadcasting is a silent no-op, and a build with no `VITE_REVERB_APP_KEY` never opens a socket and never logs one.
  Laravel Cloud sets the `REVERB_*` variables for the server but not the `VITE_REVERB_*` ones, so the environment's
  build command passes them to `npm run build`:
  `VITE_REVERB_APP_KEY="$REVERB_APP_KEY" VITE_REVERB_HOST="$REVERB_HOST" VITE_REVERB_PORT="$REVERB_PORT" VITE_REVERB_SCHEME="$REVERB_SCHEME" npm run build`.
- Every live endpoint has its own rate limit and answers 429 with a line from `system.rateLimit`. Each live POST takes
  JSON of at most 512 bytes: a larger body answers 413 and any other kind of body 415, before anything reads it. The
  application has no forms, so method spoofing is off.

## Messages a day

The smallest managed Reverb plan allows 100 connections and 200,000 messages a day of up to 10 KB. A boss message,
with its channel and event name, is well under 1 KB. The worst case counts one message for each connection a broadcast is delivered to.

- A band brought down by one visitor tapping four times a second: the largest boss lasts 1,000 seconds, which to at most
  100 listeners is 100,000 messages. The more people tap, the sooner it ends.
- A boss nobody finishes: 3,600 seconds to 100 listeners is 360,000 messages, which alone is more than the day allows.
- The connection limit caps all bands together at 100 deliveries a second, so a busy night across the bands could reach
  millions.

The server does not try to count deliveries itself: the page count it knows is not the number of open sockets. Past the
day's allowance or the 100th connection, Reverb refuses, the failed broadcast is reported, and the fight lives on its
own hit responses and the 10-second poll, which run whatever the socket does.

## What is kept, and for how long

| What | Cache key | Kept for |
|---|---|---|
| That a page beat this minute | `live:beat:{minute}:{digest}`, 16 bytes of a SHA-256 of the app key, minute and id | 2 minutes |
| Beats per minute, overall and per band | `live:awake:…:{minute}` | 3 minutes |
| Pages an address added this minute | `live:beat:{minute}:address:{digest}`, 16 bytes of a SHA-256 of the app key, minute and address | 2 minutes |
| Urges resisted per UTC day | `live:resisted:{date}` | 2 days |
| That a page's win was counted today | `live:resisted:{date}:{digest}`, 16 bytes of a SHA-256 of the app key, date and id | 1 day |
| A band's boss: generation, health and hits | `live:uup:{offset}:{night}:…` | 2 hours |
| Hits per 10 seconds of a band's hour | `live:echoes:{offset}:{night}:…` | 2 days |
| Broadcast bookkeeping: the band's lock and the stamp of its last message | `live:uup:{offset}:…` | 5 seconds to 2 hours |
| The rate limiter's bucket | `rate_limit:` and 16 bytes of a SHA-256 of the bucket and the address | until the bucket is full again, at most an hour |

The address comes from the framework's proxy-aware client address and is never stored as it is: only that truncated
hash, inside the limiter's key.

## Caching the state

`GET /api/live/state` answers with `Cache-Control: private, no-store`. The answer depends on the band in its query and on
the minute, and the edge network must never hand one band's boss to another or keep an hour-old count; `no-store` also
keeps the browser from reusing it.

## Consequences

- Numbers are estimates and never invented. Quiet hours look quiet.
- Nothing depends on a scheduled task running on exactly one instance. The spec's stack proof lists such a check; this
  design does not rely on its result.
- Correctness across several instances rests on the shared cache, which is why shared state goes through its interface.
  A memory cache that vanishes when the instance sleeps loses at most the counts above, which all expire soon anyway.
