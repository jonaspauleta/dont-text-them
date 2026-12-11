# How this was made

Don't Text Them was researched, designed, written and built by AI agents. A human typed the messages listed on `/slop` and
approved the results. This folder keeps what the agents were given and how the work was routed, so the process can be read,
questioned and reused. Nothing here runs in the product.

| Path | What it is |
| --- | --- |
| [`workflows/`](workflows) | The orchestration scripts, kept exactly as they ran |
| [`prompts/`](prompts) | The review prompt templates the task loop fills in |
| [`routing.md`](routing.md) | Which model did which kind of work, and why |
| [`build-log.md`](build-log.md) | One row per plan task: who built it, how many review rounds, what the reviews found |
| [`../slop/ledger.json`](../slop/ledger.json) | Token, agent and tool-call counts for the planning runs and each build task, and the human messages |
| [`../slop/build.json`](../slop/build.json) | The revision measured and its commit count, tests, lines, first-load size, the parts loaded later and the live proof, written by `npm run slop:stats` |

## The order of work

1. **Research sweeps with claim checking** ([`01`](workflows/01-research-sweep.js), [`02`](workflows/02-research-tech-flex.js)).
   Ten angles on what makes a page funny and shareable, then four on pages that impress developers. Each angle returns
   claims with source links. A second agent opens every source and tries to refute the claim, and a completeness critic
   names the gaps, which get their own research. Output: [`docs/research/`](../docs/research).
2. **A four-angle design panel with judges** ([`03`](workflows/03-design-panel.js)). Four research gaps are filled and
   checked, then four designers each write a full concept from one lens: comedy, game feel, technical flex, sharing. Four
   judges, one per lens, score every design and list the ideas to keep and kill. Output: [`docs/research/design-panel.json`](../docs/research/design-panel.json).
3. **A writers' room with two judges per line** ([`04`](workflows/04-writers-room.js)). Twelve writers each own one
   category of copy. Every line is then scored twice: once for how hard it lands, once for craft and broken content rules.
   Output: [`content/jokes.json`](../content/jokes.json).
4. **The spec** ([`docs/spec.md`](../docs/spec.md)), written from the panel's winning ideas with the owner, then a
   **scaffold spike** ([`05`](workflows/05-scaffold-spike.js)) that proved the framework builds and answers a health
   check.
5. **The plan** ([`docs/plan.md`](../docs/plan.md)): numbered tasks with exact requirements and global constraints.
6. **One task at a time** ([`06`](workflows/06-task-loop.js)):
   1. an implementer works the task brief and writes a report;
   2. an independent reviewer from another model family reads the diff against the brief, read-only, and ends with a
      machine-readable verdict line;
   3. while the verdict has open findings, a fresh implementer fixes exactly those, and a re-review checks only the fix
      ([`prompts/`](prompts));
   4. the loop stops when the review is clean, or after five fix rounds and reports that it hit the cap. "Clean" means
      the spec check passes and there are no critical or important findings, so minor findings alone do not open a fix
      round. The review count in the build log is the initial review plus one re-review per fix round.

   Results of each task go into [`build-log.md`](build-log.md).

## Which model did what

The full table is in [`routing.md`](routing.md). In short, the model fits the kind of work:

- **Haiku** reads, searches, checks claims and judges against a rubric. A claim check is confirmed by re-reading the source,
  so the cheapest model at higher effort is enough.
- **Sonnet** writes volume (the jokes) and interface code that no test fully checks.
- **Opus** writes code that a test checks, and makes the design decisions that no test can check.
- **Codex** reviews every task. A reviewer from a different model family does not share the implementer's blind spots.
- Escalation happened on evidence, a failed attempt, never in anticipation.

## How to read the scripts

The scripts are JavaScript, but node cannot run them: a workflow runner executes each one and provides the globals
`agent`, `parallel`, `pipeline`, `phase`, `log` and `args`, and a top-level `return` hands the result back. They are
kept as they ran, so they are not formatted or linted by this repository's tools.

Each file has the same shape:

1. A header comment says what it was used for, and `meta` names the phases and the model each one used.
2. Constants follow: the shared rules text, the JSON schemas that force each agent to answer in a fixed shape, and the
   lists of angles, lenses, categories or judges.
3. Prompt builders are small functions that join those constants into one prompt per agent.
4. The body runs the phases. `pipeline` pushes each item through its stages as soon as it is ready, `parallel` fans
   out and waits, and `agent(prompt, options)` runs one agent with an explicit model and effort. Each `log` line marks
   a failure the run survived.

Start with [`06-task-loop.js`](workflows/06-task-loop.js): it is the one that built the code in this repository.
