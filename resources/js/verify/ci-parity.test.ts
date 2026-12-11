import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vite-plus/test';

import { STEPS } from '../../../tools/verify-steps.ts';

const read = (path: string): string => readFileSync(path, 'utf8');

describe('CI and the git hooks run what npm run verify runs', () => {
    it('has a CI step for every verify command', () => {
        const runs = read('.github/workflows/ci.yml')
            .split('\n')
            .map((line) => /^\s*(?:- )?run: (.+)$/.exec(line)?.[1]);

        for (const { command } of STEPS) {
            expect(runs, command).toContain(command);
        }
    });

    it('runs verify without the browser tests before a push', () => {
        expect(read('.githooks/pre-push')).toContain('npm run verify -- --skip-e2e');
    });
});
