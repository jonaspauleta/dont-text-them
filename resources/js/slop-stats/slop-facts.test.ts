import { describe, expect, it } from 'vite-plus/test';

import {
    countLines,
    dirtyTreeError,
    parseStackProof,
    passedByCargo,
    passedByPlaywright,
    passedByVitest,
} from '../../../tools/slop-facts.ts';

const PROOF = [
    '# Stack proof',
    '',
    '| Measure | Result |',
    '',
    '```json',
    '{"clients":2000,"dropped":0,"expected":2400000,"received":2399999,"p95_ms":36}',
    '```',
    '',
    '```shell',
    'npm run loadtest -- --url ws://127.0.0.1:8080 --key local-key --clients 2000 --seconds 300 --rate 4',
    '```',
].join('\n');

describe('parseStackProof', () => {
    it('reads the summary line and the load test command', () => {
        expect(parseStackProof(PROOF)).toEqual({
            clients: 2000,
            seconds: 300,
            broadcasts_per_second: 4,
            messages_expected: 2_400_000,
            messages_received: 2_399_999,
            dropped: 0,
            p95_ms: 36,
        });
    });

    it('fails when the document has no summary line', () => {
        expect(() => parseStackProof('# Stack proof')).toThrow('summary');
    });

    it('fails when the summary leaves out a measure', () => {
        const without = PROOF.replace('"p95_ms":36', '"p99_ms":39');

        expect(() => parseStackProof(without)).toThrow('p95_ms');
    });

    it('fails when the document has no load test command', () => {
        expect(() => parseStackProof(PROOF.replace('--seconds 300', ''))).toThrow('command');
    });
});

describe('passedByCargo', () => {
    it('adds the passed tests of every test binary', () => {
        const output = [
            'test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.1s',
            'test result: ok. 3 passed; 0 failed; 1 ignored; 0 measured; 0 filtered out; finished in 0.0s',
            'test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.0s',
        ].join('\n');

        expect(passedByCargo(output)).toBe(15);
    });

    it('fails on a failed test', () => {
        expect(() => passedByCargo('test result: FAILED. 1 passed; 2 failed; 0 ignored')).toThrow('failed');
    });

    it('fails when no test ran', () => {
        expect(() => passedByCargo('')).toThrow('No cargo test result');
    });
});

describe('passedByVitest', () => {
    it('reads the passed tests of the report', () => {
        expect(passedByVitest({ numPassedTests: 40, numFailedTests: 0 })).toBe(40);
    });

    it('fails on a failed test', () => {
        expect(() => passedByVitest({ numPassedTests: 40, numFailedTests: 1 })).toThrow('failed');
    });
});

describe('passedByPlaywright', () => {
    it('counts the tests that passed, flaky ones included', () => {
        expect(passedByPlaywright({ stats: { expected: 30, flaky: 1, unexpected: 0, skipped: 0 } })).toBe(31);
    });

    it('fails on a failed or skipped test', () => {
        expect(() => passedByPlaywright({ stats: { expected: 30, flaky: 0, unexpected: 1, skipped: 0 } })).toThrow(
            'failed',
        );
        expect(() => passedByPlaywright({ stats: { expected: 30, flaky: 0, unexpected: 0, skipped: 2 } })).toThrow(
            'skipped',
        );
    });
});

describe('countLines', () => {
    it('counts the last line with or without a final newline', () => {
        expect(countLines('a\nb\n')).toBe(2);
        expect(countLines('a\nb')).toBe(2);
        expect(countLines('')).toBe(0);
    });
});

describe('dirtyTreeError', () => {
    it('accepts a clean tree', () => {
        expect(dirtyTreeError('')).toBeUndefined();
        expect(dirtyTreeError('\n')).toBeUndefined();
    });

    it('names the changed and the untracked files, and says what to do', () => {
        const error = dirtyTreeError(' M src/main.rs\n?? notes.txt\n');

        expect(error).toMatch(/src\/main\.rs/);
        expect(error).toMatch(/notes\.txt/);
        expect(error).toMatch(/commit or stash/i);
    });

    it('names the first five files and counts the rest', () => {
        const error = dirtyTreeError(Array.from({ length: 8 }, (_, i) => ` M file-${i}.ts`).join('\n'))!;

        expect(error).toMatch(/file-4\.ts/);
        expect(error).not.toMatch(/file-5\.ts/);
        expect(error).toMatch(/and 3 more/);
    });
});
