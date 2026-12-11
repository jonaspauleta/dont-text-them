import { describe, expect, it } from 'vite-plus/test';

import { type Execution, parseVerifyArgs, runSteps } from '../../../tools/verify-runner.ts';
import { type Step } from '../../../tools/verify-steps.ts';

const step = (name: string, extra: Partial<Step> = {}): Step => ({ name, command: `run ${name}`, ...extra });

/** Runs the steps with a scripted executor: commands not listed in `results` pass. */
function run(
    steps: Step[],
    { results = {}, hasEnvFile = true }: { results?: Record<string, Execution>; hasEnvFile?: boolean } = {},
) {
    const executed: string[] = [];
    const lines: string[] = [];
    const outcome = runSteps(steps, {
        execute: (command) => {
            executed.push(command);

            return results[command] ?? { status: 0 };
        },
        hasEnvFile,
        now: () => 0,
        log: (line) => lines.push(line),
    });

    return { executed, lines, outcome };
}

describe('parseVerifyArgs', () => {
    it('runs the browser tests by default', () => {
        expect(parseVerifyArgs([])).toEqual({ skipE2e: false });
    });

    it('skips them with --skip-e2e', () => {
        expect(parseVerifyArgs(['--skip-e2e'])).toEqual({ skipE2e: true });
    });

    it('rejects an unknown flag', () => {
        expect(() => parseVerifyArgs(['--bogus'])).toThrow(/--bogus/);
    });

    it('rejects a positional argument', () => {
        expect(() => parseVerifyArgs(['lint'])).toThrow();
    });
});

describe('runSteps', () => {
    const steps = [step('Format'), step('Lint'), step('Tests')];

    it('runs every step in order and prints a heading for each', () => {
        const { executed, lines, outcome } = run(steps);

        expect(executed).toEqual(['run Format', 'run Lint', 'run Tests']);
        expect(lines.filter((line) => line.includes('['))).toEqual([
            '\n[1/3] Format: run Format',
            '\n[2/3] Lint: run Lint',
            '\n[3/3] Tests: run Tests',
        ]);
        expect(outcome.failure).toBeUndefined();
        expect(lines.at(-1)).toBe('\nverify: all 3 steps passed in 0s.');
    });

    it('stops at the first failure and names the step', () => {
        const { executed, lines, outcome } = run(steps, { results: { 'run Lint': { status: 101 } } });

        expect(executed).toEqual(['run Format', 'run Lint']);
        expect(outcome.failure).toMatchObject({ index: 1, step: { name: 'Lint' }, exitCode: 101 });
        expect(lines.at(-1)).toBe('\nverify: FAILED at step 2 of 3, "Lint" (exit 101), after 0s.');
    });

    it('reports a command that could not start, not a signal', () => {
        const { lines, outcome } = run(steps, {
            results: { 'run Format': { status: null, error: new Error('spawn ENOENT') } },
        });

        expect(outcome.failure?.index).toBe(0);
        expect(lines.at(-1)).toContain('could not start: spawn ENOENT');
    });

    it('reports a command killed by a signal', () => {
        const { lines } = run(steps, { results: { 'run Format': { status: null } } });

        expect(lines.at(-1)).toContain('terminated by a signal');
    });

    describe('browser steps', () => {
        const withBrowser = [step('Format'), step('Browser', { browser: true })];

        it('runs the earlier steps before failing on a missing .env, and names the step', () => {
            const { executed, lines, outcome } = run(withBrowser, { hasEnvFile: false });

            expect(executed).toEqual(['run Format']);
            expect(outcome.failure).toMatchObject({ index: 1, step: { name: 'Browser' } });
            expect(lines.at(-1)).toMatch(/^\nverify: FAILED at step 2 of 2, "Browser" \(missing \.env.*--skip-e2e/);
        });

        it('runs them when .env exists', () => {
            expect(run(withBrowser).executed).toEqual(['run Format', 'run Browser']);
        });

        it('does not need .env when the browser steps are left out', () => {
            const { executed, outcome } = run(withBrowser.slice(0, 1), { hasEnvFile: false });

            expect(executed).toEqual(['run Format']);
            expect(outcome.failure).toBeUndefined();
        });
    });
});
