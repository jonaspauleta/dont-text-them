# 0004. A live layer with no identity and no scheduler

Status: accepted. The transport passed its local proof (`docs/stack-proof.md`); the live layer is Task 10 in `docs/plan.md`.

## Context

Strangers can see each other being weak at the same moment: a count of people awake, and a shared "U UP?" boss during
the local hours of 02:00 to 02:59. This must not break the zero-storage rule (0001), and the single-player game must work
without it.

## Decision

- Presence has no identity. Each open page holds a random id in memory only and sends a beat every 30 seconds. The server
  keeps per-minute counters in the cache with atomic increments and estimates "awake now" from the last full minute. No
  cookie, no stored id, and no address kept beyond rate limiting.
- The boss has no scheduler. A visitor's band is their UTC offset in minutes, and the server decides from that offset and
  its own clock whether the band is inside its 02:00 hour. Offsets that are not real are rejected.
- Hits are batched by the client and capped and rate limited by the server. Health is broadcast on a public channel.
- With fewer than 5 people present the page says so and replays anonymous "echoes" from earlier nights, labelled honestly.
- No names, no chat and no free text between visitors, so there is nothing to moderate.
- If the socket fails the client polls every 10 seconds, and if that fails it says so in a line of copy.

## Consequences

- Numbers are estimates and never invented. Quiet hours look quiet.
- Nothing depends on a scheduled task running on exactly one instance. The spec's stack proof lists such a check; this
  design does not rely on its result.
- Correctness across several instances rests on the shared cache, which is why shared state goes through its interface.
