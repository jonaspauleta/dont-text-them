// The control flow behind `npm run verify`: argument parsing and running the steps in order.
// The command executor and the clock are arguments so resources/js/verify/verify-runner.test.ts can script them.
import { parseArgs } from 'node:util';

import { type Failure, type Outcome, type Step, heading, summary } from './verify-steps.ts';

export interface Execution {
    status: number | null;
    /** Set when the command could not be started at all. */
    error?: Error;
}

export interface Runtime {
    execute: (command: string) => Execution;
    hasEnvFile: boolean;
    now: () => number;
    log: (line: string) => void;
}

export function parseVerifyArgs(argv: readonly string[]): { skipE2e: boolean } {
    const { values } = parseArgs({
        args: [...argv],
        options: { 'skip-e2e': { type: 'boolean', default: false } },
        strict: true,
        allowPositionals: false,
    });

    return { skipE2e: values['skip-e2e'] };
}

const MISSING_ENV = 'missing .env, run "cp .env.example .env && cargo run -- key:generate" or pass --skip-e2e';

function attempt(step: Step, { execute, hasEnvFile }: Runtime): Pick<Failure, 'exitCode' | 'reason'> | undefined {
    if (step.browser && !hasEnvFile) {
        return { exitCode: null, reason: MISSING_ENV };
    }

    const { status, error } = execute(step.command);
    if (error !== undefined) {
        return { exitCode: null, reason: `could not start: ${error.message}` };
    }

    return status === 0 ? undefined : { exitCode: status };
}

/** Runs the steps in order, stops at the first one that fails, and logs a heading per step and one summary line. */
export function runSteps(steps: readonly Step[], runtime: Runtime): Outcome {
    const startedAt = runtime.now();
    let failure: Failure | undefined;

    for (const [index, step] of steps.entries()) {
        runtime.log(`\n${heading(index, steps.length, step)}`);

        const problem = attempt(step, runtime);
        if (problem !== undefined) {
            failure = { index, step, ...problem };
            break;
        }
    }

    const outcome = { total: steps.length, elapsedMs: runtime.now() - startedAt, failure };
    runtime.log(`\n${summary(outcome)}`);

    return outcome;
}
