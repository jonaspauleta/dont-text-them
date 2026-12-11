# Which model did which work

The controller session planned, decided, wrote the briefs and integrated. Apart from two small CI fixes
([f0824c7](https://github.com/jonaspauleta/dont-text-them/commit/f0824c7) and [aecb2b6](https://github.com/jonaspauleta/dont-text-them/commit/aecb2b6)),
it did not write code.

| Work | Model and effort | Why |
|---|---|---|
| Web research, one angle per agent | Haiku, medium | Reading and summarising is cheap work |
| Checking each research claim against its source | Haiku, extra high | A claim check is confirmed by re-reading the source |
| Completeness critic and judges | Haiku, high | Rule-heavy scoring against a rubric |
| Four rival product designs | Opus, medium | Design decisions that no test can check |
| Joke writing, 12 categories | Sonnet, medium | Everyday writing in volume |
| Code that a test checks (skeleton, renderers, rules) | Opus, low | First try for checkable code |
| Interface work that no test fully checks | Sonnet, high | Untested UI needs more care per edit |
| Steps where a wrong choice forces rework elsewhere (sprite format, live layer) | Opus, medium | Architecture and design decisions |
| Running commands and reporting output | Haiku, low | No judgement involved |
| Code review of every task | Codex (GPT), high, read-only | An independent reviewer from a different model family |

A fixer moved up a model or effort after rounds that did not close the findings. The build log names those tasks, and
the final fix wave ran the server fixes on Opus, medium and the rest on Sonnet, high.
