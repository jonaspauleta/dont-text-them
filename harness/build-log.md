# Build log

One row per plan task in [`docs/plan.md`](../docs/plan.md), filled in when the task is accepted.

- **Implementer**: the model and effort that wrote the task.
- **Review rounds**: how many times an independent reviewer read the diff, including the first.
- **Findings fixed**: Critical and Important findings fixed across those rounds.
- **Notes**: anything a later reader should know: an escalation, a finding the implementer disputed, a deferred item.

## Tasks

| Task | Implementer | Review rounds | Findings fixed | Notes |
| --- | --- | --- | --- | --- |
| 1. Lean, cookie-free skeleton with test harness | Opus, low | 2 | 7 | The reviewer could not confirm the local run from the diff, so the controller re-ran every check. One minor item deferred to the final review: the premise can show twice for one frame. |
| 14. Engineering and agent harness | Sonnet, high | 3 | 8 | Added on the owner's instruction after Task 1. One finding was about the commit trailer naming the wrong model; the rule now says each commit names the model that made it. |
| 2. Realtime proof and load-test tool | Opus, low | 4 | 12 | The reviewer rejected the first load test for measuring against what arrived, not what was sent. The final run held 2,000 clients for 300 seconds with no drops and a 95th-percentile delay of 36 ms. |
| 3. Game data and copy | Sonnet, high | 3 | 9 | The implementer disputed one finding and was right: the closing quote keeps its real attribution, as the spec says. The no-real-people rule now names that exception. |
| 4. Sprite generator in TypeScript, with golden vectors | Opus, medium | 3 | 6 | Medium effort because the sprite format is the contract both renderers share. The review made the golden file cover all 2,024 monsters with one hash, and the controller looked at the sprite sheet before accepting. |
| 5. Rust sprite renderer and share images | Opus, low | 4 | 8 | The Rust renderer matches all 2,024 golden sprites. The implementer stopped on a real defect in the plan (images cached forever at addresses with no version). The controller amended the plan to one day of caching, and the fix followed. A warm share image takes about 5 ms. |
| 6. Battle rules and the session state machine | Opus, low, then Opus, medium for rounds 4 and 5 | 6 | 7 | The first implementer stopped with evidence that the tuning targets could not be met: a player who always attacked lost to three of the seven monster types. The controller ruled that every won fight halves the urge and added a target per monster type. One finding is parked: the first code was written before its tests, which cannot be undone. Two rounds were spent re-reporting it, so the loop now stops when a fix round changes nothing. |
| 7. The game screen | Sonnet, high | 6 | 18 | The largest review: 10 findings in the first round. Two were defects in the plan and needed rulings: the picker places parts in pick order and the reveal cuts to the canonical monster after a dark hold, and offline play is promised from the moment the flags can be tapped. The controller looked at a screenshot of every phase. One finding is parked and handed to Task 8: replaying the same flags in the same order skips the last part's snap. |
| 8. Chaos layers, the governor and sound | Sonnet, high | 4 | 13 | The first review found effects that skipped the governor. After the fixes every flash, particle and layer asks it first. This task also fixed the finding parked from Task 7. The controller looked at a screenshot of each chaos level, CALM and the debug panel. |
| 9. The cookie boss and the endings, finished | Sonnet, high, then Opus, medium for rounds 4 and 5 | 6 | 14 | Most rounds chased the escaping reject button at ever smaller screens (down to 140 px wide at 200% zoom). One finding is parked for the final fix wave: on a 160 by 270 screen the escape lines can scroll out of view inside the banner. The fix is to repeat each line in the panel log. |
| 10. The live layer | Opus, medium | 6 | 15 | Fitted to managed Reverb limits before it was written: one message a second per time zone, a socket only for the boss fight, polling for everyone else. The fix rounds grew a state machine to stop one rare extra message, at the price of silencing a time zone for a night. The controller ruled the limit a best-effort cost guard and the code got simpler. Checks against a real Reverb cluster and a shared cache are still open. |
| 11. The /slop page | Sonnet, high | 4 | 14 | The reviewer caught the page claiming things its own receipts did not support, so two jokes were reworded until they were true. A test now fails if the page prints a number that is in neither receipts file. |
| 12. Sharing and link previews | Sonnet, high | 4 | 9 | The result screen now shows the tall story image so a long press saves it. The typed name is drawn onto a copy in the browser and never sent. The controller's own check of the raw HTML found the preview title falling back to the framework's default name when APP_NAME is unset. |
