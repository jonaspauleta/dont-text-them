// Reads a GitHub Actions workflow the way resources/js/verify/ci-parity.test.ts needs it: does every command of
// `npm run verify` run in CI, with nothing that could skip it or forgive its failure?
import { parse } from 'yaml';

interface Step {
    run?: unknown;
    if?: unknown;
    shell?: unknown;
    'continue-on-error'?: unknown;
}

interface Job {
    if?: unknown;
    needs?: unknown;
    'continue-on-error'?: unknown;
    defaults?: { run?: { shell?: unknown } };
    steps?: Step[];
}

interface Workflow {
    on?: unknown;
    defaults?: Job['defaults'];
    jobs?: Record<string, Job>;
}

/** Only a literal false means that a failure fails the job: an expression could be true. */
const mayFail = (value: unknown): boolean => value !== undefined && value !== false;

function runsForPullRequests(on: unknown): boolean {
    if (typeof on === 'string') return on === 'pull_request';
    if (Array.isArray(on)) return on.includes('pull_request');

    return typeof on === 'object' && on !== null && 'pull_request' in on;
}

/** The names of the jobs `name` waits for, directly or through others: a skipped or forgiven one skips it too. */
function needed(name: string, jobs: Record<string, Job>, seen = new Set<string>()): Set<string> {
    const needs = jobs[name]?.needs;
    for (const other of typeof needs === 'string' ? [needs] : Array.isArray(needs) ? needs : []) {
        if (typeof other !== 'string' || seen.has(other)) continue;
        seen.add(other);
        needed(other, jobs, seen);
    }

    return seen;
}

/** What is wrong with the workflow text: a command no step runs as written, or a way for one to be skipped or ignored. */
export function workflowProblems(text: string, commands: readonly string[]): string[] {
    const workflow = (parse(text) ?? {}) as Workflow;
    const jobs = Object.entries(workflow.jobs ?? {});
    const problems: string[] = [];

    if (jobs.length === 0) problems.push('the workflow has no jobs');
    if (!runsForPullRequests(workflow.on)) problems.push('the workflow does not run for pull requests');
    if (workflow.defaults?.run?.shell !== undefined) problems.push('the workflow sets its own shell');

    for (const command of commands) {
        const found = jobs.flatMap(([name, job]) =>
            (job.steps ?? [])
                .filter((step) => typeof step.run === 'string' && step.run.trim() === command)
                .map((step) => ({ name, job, step })),
        );
        if (found.length === 0) problems.push(`no step runs "${command}"`);

        for (const { name, job, step } of found) {
            if (step.if !== undefined) problems.push(`"${command}" has a step condition`);
            if (mayFail(step['continue-on-error'])) problems.push(`"${command}" may fail without failing the job`);
            if (step.shell !== undefined) problems.push(`"${command}" sets its own shell`);
            if (job.if !== undefined) problems.push(`job "${name}" has a condition`);
            if (mayFail(job['continue-on-error'])) problems.push(`job "${name}" may fail without failing the run`);
            if (job.defaults?.run?.shell !== undefined) problems.push(`job "${name}" sets its own shell`);
            for (const other of needed(name, workflow.jobs ?? {})) {
                const before = workflow.jobs?.[other];
                if (before?.if !== undefined) problems.push(`job "${name}" needs "${other}", which has a condition`);
                if (mayFail(before?.['continue-on-error'])) {
                    problems.push(`job "${name}" needs "${other}", which may fail without failing the run`);
                }
            }
        }
    }

    return [...new Set(problems)];
}
