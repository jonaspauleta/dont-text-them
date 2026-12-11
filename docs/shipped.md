# What shipped

[The spec](spec.md) and [the plan](plan.md) are the design as approved on 2026-12-11, before the build, and are kept as they
were. This page lists where what was built differs from them. Where they disagree, this page and the code win, and
[the decision records](decisions/) give the reasons.

| Topic | Spec and plan | Shipped |
| --- | --- | --- |
| Broadcast rate | The boss pool is broadcast 4 times a second | At most about once a second for each time zone, and only when it changed, because the smallest managed Reverb plan allows 200,000 messages a day. The stack proof still ran at 4 a second, the worst case ([0004](decisions/0004-live-layer-without-identity-or-scheduler.md), [stack proof](stack-proof.md)) |
| When the socket opens | A public broadcast channel carries the counter and the boss | The socket opens only when the visitor enters the boss fight and closes when they leave it. Nothing but the boss fight opens one |
| Presence | A broadcast counter of who is awake | Each open page sends a heartbeat every 30 seconds under a random id kept in memory. The server counts a page once a minute under a keyed digest and estimates "awake now" from the last full minute. Nothing about presence is broadcast |
| Polling | Polling every 10 seconds if the socket fails | The fight asks for the state every 10 seconds whatever the socket does, because the socket carries only the boss, not who is awake or the echoes. Without Reverb that poll is all there is |
| Boss health | Scales with the people present | 400 hit points plus 40 for each other person awake in the band, never more than 4,000, so a few visitors can still win |
| Receipts files | One file, `slop/ledger.json` | Two. `slop/ledger.json` holds agents, tokens, tool calls and the human messages. `slop/build.json` holds what `npm run slop:stats` measured: the revision, tests, lines, first-load size, the parts that load later and the live proof. Both are compiled into the binary and served at `/slop` and `/slop/build.json` |
| Share images | The plan promises an edge purge on every deployment | They are cached for one day (`public, max-age=86400`, not immutable) and nothing in this repository purges the edge cache. Each picture has one address: any other address that draws it answers `301` to that one |
| Sharing | The share button appears only where the browser can share, else "Hold the image to save" and "Open in browser" | The image is always shown with "Hold the image to save", and Copy link is always there. Share appears where the browser can share, and waits for the story file where the browser shares files. Inside the Instagram and X browsers the page shows the picture's own address to copy and open in a real browser |
| The footer | A footer line on the picker, the result, `/slop` and the 404 page | The picker, the failed-download screen and the 404 page carry the line to the receipts. The result screen carries the whole footer: credit, helpline and that line. `/slop` carries the helpline and that line, without the credit. The fights, the reveal, the countdown and the friend's link leave it out, so every in-game screen fits a phone at 390 by 844 and at 390 by 664 pixels without scrolling |
| Helpline | Not chosen yet | [findahelpline.com](https://findahelpline.com), in the footer of the result and `/slop` and under a loss |
| Test hooks | `?test=1` and `#debug` | They work only on a server started with `TEST_HOOKS=true`, so a copied test address plays like any other |
| Stack proof | A first build step, pass or fail, on staging, with a scheduled task on one instance | The staging build and `/up` passed. The transport proof ran locally only: 2,000 visitors, 5 minutes, p95 36 ms on one machine. The managed Reverb cluster and Valkey cache were attached to staging on 2026-12-11, and a browser at its own 2am fought the boss over the socket there. The 2,000-visitor run is still local only. Nothing is scheduled, so that check was dropped. |
| The repository | A private repository | Public, as of 2026-12-11. The staging environment serves `donttextthem.lol`, and it sends `noindex` until the owner allows indexing |
| Picking for the visitor | If the visitor does nothing for 6 seconds, the page picks for them | Removed on 2026-12-11 after the owner played it, because it fired on visitors who were still reading the flags. Only the visitor's taps or a friend's link choose the flags |
| Favicon | Not planned | The page shipped with an empty icon. On 2026-12-11 the owner asked for a favicon: `/favicon.ico`, `/icon.png` and `/apple-touch-icon.png` are drawn by the sprite renderer from the link-preview monster, with no image file added |
| Research verdicts | A checker's verdict on each claim in `docs/research/` | 116 of the 163 claims in `sweep-general.json` and every claim in the other two files. The 47 claims found by filling gaps were not checked |

## Limits added after the final review

- **Share images.** Drawing runs off the request threads, `SHARE_RENDERS` (2 by default) at a time. A request that finds
  every place taken for 500 ms gets `503` with `Retry-After: 5`. Each address may ask for 60 pictures a minute.
- **Live calls.** Every POST takes JSON of at most 512 bytes (`413` above that, `415` for any other kind). A page counts one
  urge resisted a day, and an address may report 5 wins an hour. A page may send 480 batches of hits a minute, and an
  address 2,400. One address adds at most 4 pages to a minute's presence count.
- **A win longer than 99:59** gets the untimed verdict on its story image.

## Still open

- Playing it from an Instagram story and an X post on a real iPhone and a real Android phone. The browser tests use a
  phone-sized Chromium and a stubbed share sheet.
- State surviving a restart of the app (not tested), and any load beyond a handful of connections on the managed Reverb
  cluster.
