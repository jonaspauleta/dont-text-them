# How this was made

Don't Text Them was researched, designed, written and built by AI agents. A human typed the messages listed on `/slop` and
approved the results. This folder keeps what the agents were given and how the work was routed, so the process can be read,
questioned and reused. Nothing here runs in the product.

| Path | What it is |
| --- | --- |
| [`workflows/`](workflows) | The orchestration scripts, as they were first used |
| [`prompts/`](prompts) | The two review prompt templates. The controller session filled in their placeholders by hand and saved each round's prompt as a file for the loop to read |
| [`routing.md`](routing.md) | Which model did which kind of work, and why. The only place the routing is written down |
| [`build-log.md`](build-log.md) | One row per plan task, then the final review and fix wave: who built it, how many review rounds, what the reviews found and the rulings, linked to the commits that carried them |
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
6. **One task at a time** ([`06`](workflows/06-task-loop.js)), run by a controller session that was not part of the loop.
   For each task the controller wrote the brief and the review prompt files, launched the workflow and read what it
   returned. Inside the workflow:
   1. an implementer works the task brief and writes a report;
   2. Codex, from another model family, reads the diff against the brief, read-only, and ends with a machine-readable
      verdict line. A command-running agent starts it and returns that line;
   3. while the verdict has open findings, a new agent fixes exactly those and a scoped re-review checks only the fix;
   4. the loop returns when the review is clean, after five fix rounds with findings still open (`cap_reached`), or when
      an implementer reports BLOCKED or NEEDS_CONTEXT or a review returns no verdict. "Clean" means the spec check passes
      and there are no critical or important findings, so minor findings alone do not open a fix round. The review count
      in the build log is the initial review plus one re-review per fix round.

   The archived script does not fill in the review templates and has no stop for a round that changes nothing. It is the
   version the build started with. The controller's notes say that it later gained a stop for a fix round that made no
   commit and a way to continue from a given round, and those versions were not kept. At the cap, or when an implementer
   stopped, the controller ruled: it parked the finding, or amended the brief and plan and had the work continue with the
   ruling in hand. [`build-log.md`](build-log.md) records each ruling and the commit that carried it.

   The final review and fix wave ran with prompts and a script written for them, which are not kept here.

## What the task loop needs

The loop does not make its own inputs. The runner has to provide:

- `args`: `repo` (a checkout on `build/v1`), `ws` (a folder for the task's files), `n`, `title`, `context`,
  `agentType`, `model` and `effort` for the implementer, `escModel` and `escEffort` for the fixer from round 4, and
  `codexEffort`.
- In `ws`, before it starts: `constraints.md`; `task-<n>-brief.md`; and `task-<n>-review-prompt-<r>.txt` for `r` from 0 to 5,
  each made from [`prompts/task-review.md`](prompts/task-review.md) (round 0) or
  [`prompts/fix-re-review.md`](prompts/fix-re-review.md) (rounds 1 to 5) with its `{repo}`, `{workspace}`, `{n}`, `{base}`
  and previous-round placeholders filled in.
- The `codex` command line tool, signed in with access to `gpt-6.2-sol`, and an agent type `runner` for the command runner.

It writes `task-<n>-report.md`, `task-<n>-review-<r>.md` and the two `task-<n>-reviewed-head` files into `ws`. The `ws`
folder of this project was never committed.

## How to read the scripts

The scripts are JavaScript, but node cannot run them: a workflow runner executes each one and provides the globals
`agent`, `parallel`, `pipeline`, `phase`, `log` and `args`, and a top-level `return` hands the result back. They are
kept as they were first used, so they are not formatted or linted by this repository's tools.

Each file has the same shape:

1. A header comment says what it was used for, and `meta` names the phases and the model each one used.
2. Constants follow: the shared rules text, the JSON schemas that force each agent to answer in a fixed shape, and the
   lists of angles, lenses, categories or judges.
3. Prompt builders are small functions that join those constants into one prompt per agent.
4. The body runs the phases. `pipeline` pushes each item through its stages as soon as it is ready, `parallel` fans
   out and waits, and `agent(prompt, options)` runs one agent with an explicit model and effort. Each `log` line marks
   a failure the run survived.

Start with [`06-task-loop.js`](workflows/06-task-loop.js): it is the one that built the code in this repository. Which model ran
each part is in [`routing.md`](routing.md).
