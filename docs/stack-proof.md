# Stack proof

The live-transport proof from section 9 of `docs/spec.md`: one public channel, 4 broadcasts a second, 2,000 simulated
visitors for 5 minutes. It passes with 95% of messages within 500 ms and under 1% dropped connections.

## Local

Run on 2026-12-11 on an Apple M6 with 24 GB of memory, macOS 27.2.1, against the release build and the local Reverb
server (`reverb:start`). Everything ran on one machine, so latency here is the server's own cost, not the network's. The 36 ms figure is from this
one run on this one machine: the same clock stamped each message and read its arrival, and nothing here measures a
network or a second host. A run across hosts needs clocks that are synchronised, and the load test now fails when a
message arrives before it was sent, which a clock ahead of the test's would cause.
The file-descriptor limit was already 1,048,576, so nothing had to be raised.

| Measure | Result |
| --- | --- |
| Connections opened | 2,000 of 2,000 |
| Connections subscribed | 2,000 of 2,000 (0 failed) |
| Connections dropped | 0 (0%) |
| Messages expected | 2,400,000 |
| Messages received | 2,400,000 |
| Messages lost | 0 (0%) |
| Malformed frames | 0 |
| Latency p50 | 22 ms |
| Latency p95 | 36 ms |
| Latency p99 | 39 ms |
| Verdict | Pass |

The summary line the load test printed, before it also counted `negative_latencies` (messages that arrived before they
were sent, which fail the run):

```json
{"clients":2000,"opened":2000,"subscribed":2000,"failed":0,"dropped":0,"drop_rate":0,"protocol_errors":0,"expected":2400000,"received":2400000,"loss_rate":0,"p50_ms":22,"p95_ms":36,"p99_ms":39}
```

The commands, each in its own terminal, with the Reverb credentials from `.env.example` and `SERVER_PORT=8787`
in the environment:

```shell
cargo build --release
./target/release/dont-text-them reverb:start
./target/release/dont-text-them
./target/release/dont-text-them live:pulse --rate=4 --seconds=360
npm run loadtest -- --url ws://127.0.0.1:8080 --key local-key --clients 2000 --seconds 300 --rate 4
```

Reverb and the app (on port 8787) start first, then the publisher, which runs longer than the test. The load test
opens 100 connections a second and starts its 300-second window only once all 2,000 have subscribed, so every connection
was held for the full 5 minutes; one that subscribes after the window opens counts as failed. Messages expected comes
from the publisher's schedule (4 a second for each connection's time in the window), not from what arrived. A lost
message ranks as never arriving in the latency percentiles, a repeated one fails the run, and pulses sent in the window
get 2 seconds after it to arrive.
