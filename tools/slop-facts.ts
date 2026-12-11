// The pure parts of tools/slop-stats.mjs: reading the stack proof and the test runners' reports, and judging whether the
// working tree is fit to measure.

export interface StackProof {
    clients: number;
    seconds: number;
    broadcasts_per_second: number;
    messages_expected: number;
    messages_received: number;
    dropped: number;
    p95_ms: number;
}

/** The measures of the stack proof's summary line that the /slop page quotes. */
const SUMMARY_KEYS = ['clients', 'expected', 'received', 'dropped', 'p95_ms'] as const;

/** The load test run and its summary line, both as docs/stack-proof.md records them. */
export function parseStackProof(markdown: string): StackProof {
    const summary = /^```json\n(\{.*\})\n```$/m.exec(markdown);
    if (summary === null) {
        throw new Error('The stack proof has no JSON summary line.');
    }
    const measures: Record<string, unknown> = JSON.parse(summary[1]!);
    for (const key of SUMMARY_KEYS) {
        if (typeof measures[key] !== 'number') {
            throw new Error(`The stack proof's summary has no ${key}.`);
        }
    }

    const command = /npm run loadtest -- .*--seconds (\d+) --rate (\d+)/.exec(markdown);
    if (command === null) {
        throw new Error('The stack proof has no load test command with --seconds and --rate.');
    }

    return {
        clients: measures.clients as number,
        seconds: Number(command[1]),
        broadcasts_per_second: Number(command[2]),
        messages_expected: measures.expected as number,
        messages_received: measures.received as number,
        dropped: measures.dropped as number,
        p95_ms: measures.p95_ms as number,
    };
}

/** The tests `cargo test` passed, from the summary line of each test binary. */
export function passedByCargo(output: string): number {
    const results = [...output.matchAll(/^test result: \w+\. (\d+) passed; (\d+) failed/gm)];
    if (results.length === 0) {
        throw new Error('No cargo test result in the output.');
    }
    if (results.some((result) => result[2] !== '0')) {
        throw new Error('A cargo test failed.');
    }

    return results.reduce((sum, result) => sum + Number(result[1]), 0);
}

export function passedByVitest(report: { numPassedTests: number; numFailedTests: number }): number {
    if (report.numFailedTests > 0) {
        throw new Error('A unit test failed.');
    }

    return report.numPassedTests;
}

export function passedByPlaywright(report: {
    stats: { expected: number; flaky: number; unexpected: number; skipped: number };
}): number {
    const { expected, flaky, unexpected, skipped } = report.stats;
    if (unexpected > 0) {
        throw new Error('A browser test failed.');
    }
    if (skipped > 0) {
        throw new Error('A browser test was skipped.');
    }

    return expected + flaky;
}

export function countLines(text: string): number {
    if (text === '') {
        return 0;
    }

    return text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
}

const SHOWN_FILES = 5;

/** Why a tree whose `git status --porcelain` is `porcelain` cannot be measured, or undefined when it is clean. */
export function dirtyTreeError(porcelain: string): string | undefined {
    const files = porcelain
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => line.slice(3));
    if (files.length === 0) {
        return undefined;
    }

    const rest = files.length - SHOWN_FILES;
    const named = files.slice(0, SHOWN_FILES).join(', ') + (rest > 0 ? ` and ${rest} more` : '');

    return `the working tree has changes (${named}). The numbers must describe a revision, so commit or stash them first.`;
}
