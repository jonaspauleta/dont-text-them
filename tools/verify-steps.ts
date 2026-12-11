// The checks behind `npm run verify`, as data, plus the pure helpers that format its output.
// CI runs these same commands (resources/js/verify/ci-parity.test.ts keeps the two in step).

export interface Step {
    name: string;
    command: string;
    /** Needs the release binary and an environment file: skipped by `--skip-e2e`. */
    browser?: boolean;
}

export interface Failure {
    index: number;
    step: Step;
    exitCode: number | null;
}

export interface Outcome {
    total: number;
    elapsedMs: number;
    failure?: Failure;
}

export const STEPS: readonly Step[] = [
    { name: 'Rust format', command: 'cargo fmt --check' },
    { name: 'Rust lint', command: 'cargo clippy --all-targets -- -D warnings' },
    { name: 'Frontend format and lint', command: 'npm run check' },
    { name: 'Types', command: 'npm run types:check' },
    { name: 'Unit tests', command: 'npm test' },
    { name: 'Rust tests', command: 'cargo test' },
    { name: 'Build assets', command: 'npm run build' },
    { name: 'Budget', command: 'npm run budget' },
    { name: 'Release build', command: 'cargo build --release' },
    { name: 'Browser tests', command: 'npm run e2e', browser: true },
];

export function selectSteps(steps: readonly Step[], options: { skipE2e: boolean }): Step[] {
    return steps.filter((step) => !(options.skipE2e && step.browser));
}

/** A browser step starts the release binary, which refuses to boot without APP_KEY from .env. */
export function missingPrerequisites(steps: readonly Step[], found: { hasEnvFile: boolean }): string | null {
    if (found.hasEnvFile || !steps.some((step) => step.browser)) {
        return null;
    }

    return 'Missing .env. Run "cp .env.example .env && cargo run -- key:generate", or pass --skip-e2e.';
}

export function formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) {
        return `${seconds}s`;
    }

    return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export function heading(index: number, total: number, step: Step): string {
    return `[${index + 1}/${total}] ${step.name}: ${step.command}`;
}

export function summary({ total, elapsedMs, failure }: Outcome): string {
    const elapsed = formatDuration(elapsedMs);
    if (failure === undefined) {
        return `verify: all ${total} steps passed in ${elapsed}.`;
    }

    const exit = failure.exitCode === null ? 'terminated by a signal' : `exit ${failure.exitCode}`;

    return `verify: FAILED at step ${failure.index + 1} of ${total}, "${failure.step.name}" (${exit}), after ${elapsed}.`;
}
