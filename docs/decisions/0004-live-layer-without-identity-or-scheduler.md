# 0004. A live layer with no identity and no scheduler

Status: accepted, and built in Task 10 of `docs/plan.md`. The transport passed its local proof (`docs/stack-proof.md`).

## Context

Strangers can see each other being weak at the same moment: a count of people awake, and a shared "U UP?" boss during
the local hours of 02:00 to 02:59. This must not break the zero-storage rule (0001), and the single-player game must work
without it. Production is one Laravel Cloud instance that may sleep, a cache that may be memory today and Valkey later,
and managed Reverb that may not be attached at all.

## Decision

- Presence has no identity. Each open page holds a random id in memory only and sends a beat every 30 seconds, starting
  when its first fight starts, so the live code stays out of the first load. The server keeps per-minute counters in the
  cache with atomic increments and estimates "awake now" from the last full minute, or the current one when it already
  counts more. No cookie, no stored id, and no address kept beyond rate limiting.
- The boss has no scheduler. A visitor's band is their UTC offset in minutes, and the server decides from that offset and
  its own clock whether the band is inside its 02:00 hour. Offsets that are not real (a multiple of 15 minutes from -12:00
  to +14:00) are rejected. The page works out the same hour from the device's clock and time zone to offer the fight
  and count down to it; the server stays the judge, and answers 404 to hits outside the hour.
- Health is set once, by the first hit of the band's night: **400 hit points for each person awake in the band, and never
  less than 400**. A band whose people all tap four times a second brings it down in about 100 seconds, however many
  they are; later arrivals make it fall faster, never grow it.
- Hits are batched by the client every 250 ms, capped at 20 a batch, and limited to 480 a minute for each address.
- The boss is broadcast on the public channel `uup.{offset}` at most once a second per band, and only when it has
  changed. A cache claim on the second decides which request sends; a request that loses it leaves one follow-up for the
  next second, so the last hits of a burst are still sent.
- With fewer than 5 people present the page says so and replays anonymous "echoes" of the night before: the count of
  hits in each 10 seconds of the band's hour, kept for two days. They are drawn faint and labelled as what they are.
- No names, no chat and no free text between visitors, so there is nothing to moderate.
- The socket opens only on the boss fight and closes on leaving it. If it fails, is refused or is not configured, the
  client polls the state every 10 seconds, and if that fails too it says so in a line from `system.offline`.
- Without Reverb there are no `REVERB_*` variables: the server swaps a `reverb` broadcaster with no key for `discard`,
  so broadcasting is a silent no-op, and a build with no `VITE_REVERB_APP_KEY` never opens a socket and never logs one.
- Every live endpoint has its own rate limit and answers 429 with a line from `system.rateLimit`.

## The message budget

The smallest managed Reverb plan allows 100 connections and 200,000 messages a day of up to 10 KB. A boss message,
with its channel and event name, is well under 1 KB. The worst case counts one message for each connection a broadcast is delivered to.

- A band brought down as designed: 100 seconds of one broadcast a second, to at most 100 listeners, is 10,000 messages.
  At one tap a second each it lasts 400 seconds: 40,000.
- A boss nobody finishes: 3,600 seconds to 100 listeners is 360,000 messages, which alone is more than the day allows.
- The connection limit caps all bands together at 100 deliveries a second, so a busy night across the bands could reach
  millions.

So the server keeps its own count of the day's deliveries in the cache, adding the band's awake count (1 to 100) for
each broadcast, and stops broadcasting at 180,000, leaving a tenth of the allowance for what it cannot count. After
that, and for every visitor past the 100th connection, the fight lives on its own hit responses and the 10-second
poll, which the page shows exactly as it does when the socket fails.

## What is kept, and for how long

| What | Cache key | Kept for |
|---|---|---|
| That a page id beat this minute | `live:beat:{minute}:{id}` | 2 minutes |
| Beats per minute, overall and per band | `live:awake:…:{minute}` | 3 minutes |
| Urges resisted per UTC day | `live:resisted:{date}` | 2 days |
| A band's boss: health and hits | `live:uup:{offset}:{night}:…` | 2 hours |
| Hits per 10 seconds of a band's hour | `live:echoes:{offset}:{night}:…` | 2 days |
| Broadcast bookkeeping and the day's message count | `live:uup:{offset}:…`, `live:messages:{date}` | 2 seconds to 2 days |
| The rate limiter's bucket | `rate_limit:` and 16 bytes of a SHA-256 of the bucket and the address | until the bucket is full again, at most a minute |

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
