// Used once, on 2026-12-11, to scaffold the Laravel for Rust skeleton on a spike branch and check it independently.
// Takes args.repo, args.report and args.scratch. One scaffolding agent (Opus, low) writes its findings to args.report, then
// a command runner (Haiku, low) reruns build, lint, tests and a health check and reports the output verbatim.
// The workflow runner provides agent, phase and log.

export const meta = {
  name: 'dtt-scaffold-spike',
  description: 'Scaffold the Laravel Rust skeleton on a spike branch, then verify it independently',
  phases: [
    { title: 'Scaffold', detail: 'create the Laravel Rust app inside the existing repo', model: 'opus' },
    { title: 'Verify', detail: 'run build, lint, tests and a health check, report verbatim', model: 'haiku' },
  ],
}
const REPO = args.repo
const REPORT = args.report
phase('Scaffold')
const SCHEMA = { type: 'object', properties: {
  status: { type: 'string', enum: ['DONE', 'DONE_WITH_CONCERNS', 'BLOCKED'] },
  commits: { type: 'array', items: { type: 'string' } },
  build_cmd: { type: 'string' }, test_cmd: { type: 'string' }, run_cmd: { type: 'string' }, frontend_build_cmd: { type: 'string' },
  port: { type: 'number' },
  versions: { type: 'string' },
  concerns: { type: 'array', items: { type: 'string' } },
}, required: ['status', 'commits', 'build_cmd', 'test_cmd', 'run_cmd', 'frontend_build_cmd', 'versions', 'concerns'] }
const s = await agent([
  'You are setting up the skeleton of a new project. Work only inside ' + REPO + ' on the git branch spike/stack-proof (already checked out). Do not dispatch subagents.',
  '',
  'GOAL: scaffold a Laravel Rust application (Laravel for Rust, first beta released 2026-12-01, built on Axum and Tokio) with an Inertia + React frontend, at the ROOT of this repository, so that it builds, passes its own tests and answers a health check locally.',
  '',
  'FACTS YOU NEED:',
  '- The new Laravel CLI is at ~/.laravel/bin/laravel (version 0.5.2). Always call it by that absolute path: the plain "laravel" on PATH is an older PHP installer. "laravel new NAME --rust" creates a Rust application in a new directory. It may ask questions; read the documentation first and answer for React with Inertia. If it insists on a terminal, find the non-interactive route in the docs.',
  '- Documentation: https://laravel.com/rust/docs/installation and the other pages under https://laravel.com/rust/docs, plus the Laravel Cloud guide https://laravel.com/cloud/docs/deploy-guides/laravel-rust. Read the installation, routing, frontend, websockets, cache, scheduling, testing and deployment pages before you write anything. This framework is newer than your training data: trust the docs and the generated code over memory, and check every API against them.',
  '- The repository already holds docs/, content/, slop/ and a .gitignore. Keep them. Scaffold into a temporary directory under ' + args.scratch + ' and move the generated files into the repository root (no nested app directory). Merge the two .gitignore files.',
  '- Rust 1.100 and Node 24 are installed. Do not install global tools, do not change shell configuration, do not touch anything outside the repository and the temporary directory.',
  '',
  'WHAT TO DELIVER:',
  '1. The generated application at the repository root, unchanged except where needed to build.',
  '2. Exact version pins: the laravel-rust dependency pinned to the exact released version, a rust-toolchain.toml, and Cargo.lock and the npm lock file committed.',
  '3. These all pass locally: the release or debug build, the test suite, cargo fmt --check, cargo clippy with warnings as errors, and the frontend build. If the generated code itself fails fmt or clippy, fix it minimally and say so.',
  '4. Start the application, confirm GET /up returns 200 and GET / returns 200, then stop it. Stop every process you start.',
  '5. A short README.md section "Development" with the exact commands to install, build, test and run.',
  '6. One or more commits on spike/stack-proof using conventional commit messages (for example "chore: scaffold Laravel Rust application"). End each message with these two lines:',
  '   Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
  '   Claude-Session: https://claude.ai/code/session_01T3AsPgLKM2jE5zdJfzJNHa',
  '   Do not push.',
  '',
  'ALSO FIND OUT AND REPORT (read the generated code and docs, do not guess):',
  '- The project layout: where routes, handlers, frontend pages, config and tests live.',
  '- Whether the default middleware sets any cookie or session on a plain page view, and how to turn that off (the product must set zero cookies).',
  '- How Reverb broadcasting is enabled (cargo feature, env vars, start command) and which client library the frontend uses.',
  '- Which cache and database drivers the skeleton uses by default, and whether the app can run with no database at all.',
  '- How a route can return a binary response such as a PNG.',
  '- How scheduled tasks are declared.',
  '- How long a clean release build takes on this machine.',
  '- Anything in this beta that is broken, missing or surprising.',
  '',
  'REPORT: write the full findings to ' + REPORT + ' as Markdown. Return only the structured summary: status, commit hashes, the exact commands, the port, versions and a list of concerns.',
].join('\n'), { label: 'scaffold Laravel Rust skeleton', phase: 'Scaffold', schema: SCHEMA, agentType: 'general-purpose', model: 'opus', effort: 'low' })
if (!s || s.status === 'BLOCKED') return { scaffold: s, verify: null }
phase('Verify')
const v = await agent([
  'Run these checks in ' + REPO + ' and report each command, its exit code and the last 15 lines of its output, verbatim. Change no files. Stop any process you start.',
  '1. git status --short | head -20 ; git log --oneline -5 ; git branch --show-current',
  '2. cargo fmt --check',
  '3. cargo clippy --all-targets -- -D warnings',
  '4. ' + s.test_cmd,
  '5. ' + s.frontend_build_cmd,
  '6. ' + s.build_cmd,
  '7. Start the app in the background with: ' + s.run_cmd + ' . Wait until it listens (up to 60 seconds), then run: curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:' + (s.port || 8000) + '/up ; curl -s -D - -o /dev/null http://127.0.0.1:' + (s.port || 8000) + '/ | head -20 . Then stop the app.',
  'End with one line per check: PASS or FAIL.',
].join('\n'), { label: 'verify skeleton', phase: 'Verify', agentType: 'runner', model: 'haiku', effort: 'low' })
return { scaffold: s, verify: v }
