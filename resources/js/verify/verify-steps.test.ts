import { describe, expect, it } from 'vite-plus/test';

import {
    type Step,
    STEPS,
    formatDuration,
    heading,
    missingPrerequisites,
    selectSteps,
    summary,
} from '../../../tools/verify-steps.ts';

const step = (name: string, extra: Partial<Step> = {}): Step => ({ name, command: `run ${name}`, ...extra });

describe('STEPS', () => {
    it('has unique names and unique commands', () => {
        expect(new Set(STEPS.map((s) => s.name)).size).toBe(STEPS.length);
        expect(new Set(STEPS.map((s) => s.command)).size).toBe(STEPS.length);
    });

    it('runs cheap checks before builds, and the browser tests last', () => {
        const names = STEPS.map((s) => s.name);

        expect(names.indexOf('Rust format')).toBeLessThan(names.indexOf('Build assets'));
        expect(names.indexOf('Build assets')).toBeLessThan(names.indexOf('Budget'));
        expect(names.indexOf('Release build')).toBeLessThan(names.indexOf('Browser tests'));
        expect(names.at(-1)).toBe('Browser tests');
    });

    it('marks the browser tests as the only step that needs the release binary and an environment file', () => {
        expect(STEPS.filter((s) => s.browser).map((s) => s.name)).toEqual(['Browser tests']);
    });
});

describe('selectSteps', () => {
    const steps = [step('Lint'), step('Browser', { browser: true })];

    it('keeps every step by default', () => {
        expect(selectSteps(steps, { skipE2e: false })).toEqual(steps);
    });

    it('drops the browser steps when asked', () => {
        expect(selectSteps(steps, { skipE2e: true })).toEqual([step('Lint')]);
    });
});

describe('missingPrerequisites', () => {
    const steps = [step('Lint'), step('Browser', { browser: true })];

    it('names the environment file when a browser step would run without it', () => {
        expect(missingPrerequisites(steps, { hasEnvFile: false })).toContain('.env');
    });

    it('passes when the environment file exists or no browser step is selected', () => {
        expect(missingPrerequisites(steps, { hasEnvFile: true })).toBeNull();
        expect(missingPrerequisites([step('Lint')], { hasEnvFile: false })).toBeNull();
    });
});

describe('formatDuration', () => {
    it.each([
        [0, '0s'],
        [14_400, '14s'],
        [60_000, '1m 00s'],
        [192_000, '3m 12s'],
    ])('formats %i ms as %s', (ms, expected) => {
        expect(formatDuration(ms)).toBe(expected);
    });
});

describe('heading', () => {
    it('shows the position, the name and the command', () => {
        expect(heading(2, 10, step('Rust lint', { command: 'cargo clippy' }))).toBe('[3/10] Rust lint: cargo clippy');
    });
});

describe('summary', () => {
    it('reports a clean run on one line', () => {
        expect(summary({ total: 10, elapsedMs: 192_000 })).toBe('verify: all 10 steps passed in 3m 12s.');
    });

    it('names the failed step, its position and its exit code', () => {
        expect(
            summary({ total: 10, elapsedMs: 14_400, failure: { index: 1, step: step('Rust lint'), exitCode: 101 } }),
        ).toBe('verify: FAILED at step 2 of 10, "Rust lint" (exit 101), after 14s.');
    });

    it('says so when the step was killed by a signal', () => {
        expect(summary({ total: 3, elapsedMs: 1_000, failure: { index: 0, step: step('Lint'), exitCode: null } })).toBe(
            'verify: FAILED at step 1 of 3, "Lint" (terminated by a signal), after 1s.',
        );
    });
});
