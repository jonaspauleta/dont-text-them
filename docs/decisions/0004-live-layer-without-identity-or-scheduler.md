# 0004. A live layer with no identity and no scheduler

Status: accepted, and built in Task 10 of `docs/plan.md`. The transport passed its local proof (`docs/stack-proof.md`).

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
  estimates "awake now" from the last full minute alone. No cookie, no stored id, and no address kept beyond rate
  limiting.
- The boss has no scheduler. A visitor's band is their UTC offset in minutes, and the server decides from that offset and
  its own clock whether the band is inside its 02:00 hour. Offsets that are not real (a multiple of 15 minutes from -12:00
  to +14:00) are rejected. The page works out the same hour from the device's clock and time zone to offer the fight
  and count down to it; the server stays the judge, and answers 404 to hits outside the hour.
- Health is set once, by the first hit of the band's night: **400 hit points for each person awake in the band, and never
  less than 400**. A band whose people all tap four times a second brings it down in about 100 seconds, however many
  they are; later arrivals make it fall faster, never grow it.
- Hits are batched by the client every 250 ms, capped at 20 a batch, and limited to 480 a minute for each address. One
  atomic increment takes each batch, and a batch lands only what the boss had left before it, so batches that finish
  the boss together never overshoot it, and the echoes hold only hits that landed.
- The boss is broadcast on the public channel `uup.{offset}` at most once a second per band, and only when it has
  changed. A cache lock per band lets one sender decide at a time: it compares the boss with the last message sent, and
  the second counts from when that message was delivered. A sender gives up after 3 seconds, well inside its 5-second
  lock, so a slow Reverb can never let two senders overlap. Before it sends, it marks the message unanswered, and once
  Reverb answers it stamps the record with the delivery time and the hits sent. Reverb may still publish a message whose
  answer never came back, at any later moment, so a band left with an unanswered message hears nothing more that
  night: its fight runs on hit responses and the 10-second poll, as it does without Reverb. A 4xx answer is a refusal:
  Reverb published nothing, so the record goes back to what it was and the next change is sent as usual. A change that
  cannot go yet, because the band heard a message less than a second ago or another sender holds the lock, leaves one
  follow-up behind that tries again until it does, so the last hits of a burst are still sent.
- Each boss carries its generation: when the server first saw it, in milliseconds. The page takes the boss from its
  socket, its hit responses and its polls, and drops any of the same generation that has fewer hits than the one it
  shows, so a slow answer never brings a beaten boss back. A later generation always replaces it: the next night's
  boss, or a fresh one after the cache was lost.
- With fewer than 5 people present the page says so and replays anonymous "echoes" of the night before: the count of
  hits in each 10 seconds of the band's hour, kept for two days. They are drawn faint and labelled as what they are.
- No names, no chat and no free text between visitors, so there is nothing to moderate.
- The socket opens only on the boss fight and closes on leaving it. The fight asks for the state every 10 seconds whatever
  the socket does, because the socket carries only the boss and not who is awake or the echoes. If the socket fails, is
  refused or is not configured, that poll is all the fight hears, and if it fails too the fight says so in a line from
  `system.offline`. Pusher's habit of remembering the last transport in localStorage is pointed at the page's memory.
- Without Reverb there are no `REVERB_*` variables: the server swaps a `reverb` broadcaster with no key for `discard`,
  so broadcasting is a silent no-op, and a build with no `VITE_REVERB_APP_KEY` never opens a socket and never logs one.
- Every live endpoint has its own rate limit and answers 429 with a line from `system.rateLimit`.

## Messages a day

The smallest managed Reverb plan allows 100 connections and 200,000 messages a day of up to 10 KB. A boss message,
with its channel and event name, is well under 1 KB. The worst case counts one message for each connection a broadcast is delivered to.

- A band brought down as designed: 100 seconds of one broadcast a second, to at most 100 listeners, is 10,000 messages.
  At one tap a second each it lasts 400 seconds: 40,000.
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
| Urges resisted per UTC day | `live:resisted:{date}` | 2 days |
| A band's boss: generation, health and hits | `live:uup:{offset}:{night}:…` | 2 hours |
| Hits per 10 seconds of a band's hour | `live:echoes:{offset}:{night}:…` | 2 days |
| Broadcast bookkeeping: the band's lock, its follow-up and its last message | `live:uup:{offset}:…` | 2 seconds to 2 hours |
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
