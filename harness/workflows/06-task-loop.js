// Used once per plan task from Task 1 on. Takes args describing the task: repo, ws (the workspace folder holding the brief,
// constraints and reports), n, title, context, agentType, model, effort, escModel, escEffort and codexEffort.
// One implementer works the brief, Codex reviews the diff read-only, and a fresh implementer fixes open findings, up to five
// rounds with a scoped re-review each time. From round 4 the fixer runs on the escalation model.
// The prompts the reviews use are the templates in harness/prompts/. The workflow runner provides agent, phase and log.

export const meta = {
  name: 'sdd-task',
  description: 'One plan task: implement, review on Codex, fix and re-review up to five rounds',
  phases: [
    { title: 'Implement', detail: 'one implementer works the task brief' },
    { title: 'Review', detail: 'Codex reviews the diff for spec and quality', model: 'haiku' },
    { title: 'Fix', detail: 'fresh implementer fixes open findings, then a scoped re-review' },
  ],
}
const A = args
const IMPL = { type: 'object', properties: {
  status: { type: 'string', enum: ['DONE', 'DONE_WITH_CONCERNS', 'BLOCKED', 'NEEDS_CONTEXT'] },
  commits: { type: 'array', items: { type: 'string' } },
  head: { type: 'string' },
  test_summary: { type: 'string' },
  concerns: { type: 'array', items: { type: 'string' } },
}, required: ['status', 'commits', 'test_summary', 'concerns'] }

const common = [
  '## Your job',
  'Work from: ' + A.repo + ' (git branch build/v1, already checked out).',
  'The global constraints bind you. Read them before anything else: ' + A.ws + '/constraints.md',
  'This framework (Laravel for Rust) is newer than your training data. Read the version-matched docs through the writing-laravel-rust-apps skill in .agents/skills/ before using any framework API. Check sibling files and match their patterns.',
  'Where the brief says tests first, write the failing test, watch it fail, then implement. While iterating, run the focused test for what you are changing; run the full checks once before committing.',
  'Commit your work on build/v1 with conventional commit messages that end with the two attribution lines given in the constraints. Do not push.',
  '',
  '## You do not dispatch subagents',
  'Do all of this work yourself. Never spawn a subagent to implement part of the task, and never spawn a reviewer. A review is already scheduled after you report.',
  '',
  '## Code organisation',
  'Follow the directory map in the constraints. Each file has one clear job. If a file is growing beyond the plan\'s intent, stop and report DONE_WITH_CONCERNS. Do not restructure things outside your task.',
  '',
  '## When you are in over your head',
  'Bad work is worse than no work. Stop and report BLOCKED or NEEDS_CONTEXT when the task needs an architectural decision with several valid answers, when the framework cannot do what the brief asks, or when you are unsure your approach is correct. Say exactly what you are stuck on and what you tried.',
  '',
  '## Before reporting: self-review',
  'Read your own diff with fresh eyes. Completeness: every numbered requirement done? Quality: clear names, clean code, your best work? Discipline: nothing built that was not asked for? Testing: do tests verify behaviour, is the output free of warnings? Fix what you find.',
].join('\n')

const implPrompt = [
  'You are implementing Task ' + A.n + ': ' + A.title,
  '',
  '## Task description',
  'Read your task brief first: ' + A.ws + '/task-' + A.n + '-brief.md',
  'It is your requirements, with the exact values to use verbatim.',
  '',
  '## Context',
  A.context,
  '',
  common,
  '',
  '## Report',
  'Write your full report to ' + A.ws + '/task-' + A.n + '-report.md: what you implemented, what you tested with the commands and results, test-first evidence where the brief asks for tests first (the failing run, then the passing run), files changed, new dependencies and why, self-review findings, and concerns.',
  'Then return only the structured summary: status, commits (short hash and subject), head (the full hash of HEAD), a one-line test summary and your concerns. If BLOCKED or NEEDS_CONTEXT, put the specifics in concerns.',
].join('\n')

const fixPrompt = (round, reviewFile, fresh) => [
  'You are fixing review findings for Task ' + A.n + ': ' + A.title + ' (fix round ' + round + ' of 5).',
  fresh ? 'A prior implementer attempted this task ' + (round - 1) + ' times; you own it now. Read the report file for what was tried.' : 'An implementer finished this task and a reviewer found issues. You take over with the files below as your memory.',
  '',
  'Read, in this order:',
  '1. The task brief: ' + A.ws + '/task-' + A.n + '-brief.md',
  '2. The implementer report so far: ' + A.ws + '/task-' + A.n + '-report.md',
  '3. The review with the open findings: ' + reviewFile,
  '',
  'Fix every Critical and Important finding and every spec gap in that review. Leave Minor findings alone unless the fix is one line. Do not fix anything the review did not raise. If you believe a finding is wrong, do not silently skip it: explain why in the fix report and leave the code as it is for that finding.',
  '',
  common,
  '',
  '## Report',
  'Append a fix report to ' + A.ws + '/task-' + A.n + '-report.md under a heading "Fix round ' + round + '": for each finding, what you changed; the tests that cover the changed code, the command you ran and its output.',
  'Then return only the structured summary: status, commits, head (the full hash of HEAD), a one-line test summary and concerns.',
].join('\n')

const VERD = /VERDICT:\s*(\{[^\n]*\})/
const runReview = async (round) => {
  const promptFile = A.ws + '/task-' + A.n + '-review-prompt-' + round + '.txt'
  const outFile = A.ws + '/task-' + A.n + '-review-' + round + '.md'
  const cmd = 'codex exec --skip-git-repo-check -C ' + A.repo + ' -m gpt-6.2-sol -c model_reasoning_effort=' + A.codexEffort + ' -c service_tier=fast -s read-only -o ' + outFile + ' -- "$(cat ' + promptFile + ')" < /dev/null'
  const res = await agent([
    'Run one command and report. Change no project files.',
    '1. Run exactly this command with the longest timeout your shell tool allows (10 minutes):',
    cmd,
    '2. If the tool returns before the command has finished, do not run it again. Wait for it: check every 30 seconds whether the file ' + outFile + ' exists and is not empty, for up to 25 more minutes.',
    '3. Then run: git -C ' + A.repo + ' rev-parse HEAD > ' + A.ws + '/task-' + A.n + '-reviewed-head-next.txt',
    '4. Reply with the last line of ' + outFile + ' that starts with "VERDICT:", copied exactly, and nothing else. If the file is missing or has no such line, reply "NO_VERDICT" followed by the last 20 lines of the command output.',
  ].join('\n'), { label: 'codex review r' + round + ': task ' + A.n, phase: round === 0 ? 'Review' : 'Fix', agentType: 'runner', model: 'haiku', effort: 'low' })
  const m = res && VERD.exec(res)
  let v = null
  if (m) { try { v = JSON.parse(m[1]) } catch (e) { v = null } }
  return { round, outFile, raw: res ? String(res).slice(0, 400) : null, verdict: v }
}
const open = v => !v || v.spec !== 'pass' || (v.critical || 0) + (v.important || 0) > 0

phase('Implement')
const impl = await agent(implPrompt, { label: 'implement task ' + A.n, phase: 'Implement', schema: IMPL, agentType: A.agentType, model: A.model, effort: A.effort })
if (!impl) return { n: A.n, outcome: 'implementer_died', rounds: 0 }
if (impl.status === 'BLOCKED' || impl.status === 'NEEDS_CONTEXT') return { n: A.n, outcome: impl.status.toLowerCase(), impl, rounds: 0 }

phase('Review')
const reviews = []
let rv = await runReview(0)
reviews.push(rv)
if (!rv.verdict) return { n: A.n, outcome: 'review_failed', impl, reviews, rounds: 0 }

phase('Fix')
let round = 0
const fixes = []
while (open(rv.verdict) && round < 5) {
  round++
  const fresh = round >= 4
  // the re-review reads the head the previous review saw
  const fx = await agent(
    'First run: cp ' + A.ws + '/task-' + A.n + '-reviewed-head-next.txt ' + A.ws + '/task-' + A.n + '-reviewed-head.txt\n\n' + fixPrompt(round, rv.outFile, fresh),
    { label: 'fix r' + round + ': task ' + A.n, phase: 'Fix', schema: IMPL, agentType: fresh ? 'general-purpose' : A.agentType, model: fresh ? A.escModel : A.model, effort: fresh ? A.escEffort : A.effort })
  fixes.push({ round, fx })
  if (!fx || fx.status === 'BLOCKED' || fx.status === 'NEEDS_CONTEXT') return { n: A.n, outcome: 'fix_blocked', impl, reviews, fixes, rounds: round }
  rv = await runReview(round)
  reviews.push(rv)
  if (!rv.verdict) return { n: A.n, outcome: 'review_failed', impl, reviews, fixes, rounds: round }
  log('task ' + A.n + ' fix round ' + round + '/5: ' + JSON.stringify(rv.verdict))
}
return { n: A.n, outcome: open(rv.verdict) ? 'cap_reached' : 'clean', impl, reviews, fixes, rounds: round, last: rv }
