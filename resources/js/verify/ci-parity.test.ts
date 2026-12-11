import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vite-plus/test';

import { workflowProblems } from '../../../tools/ci-workflow.ts';
import { STEPS } from '../../../tools/verify-steps.ts';

const read = (path: string): string => readFileSync(path, 'utf8');

describe('CI and the git hooks run what npm run verify runs', () => {
    it('has a CI step for every verify command, and nothing that could skip or forgive one', () => {
        const commands = STEPS.map(({ command }) => command);

        expect(workflowProblems(read('.github/workflows/ci.yml'), commands)).toEqual([]);
    });

    it('runs verify without the browser tests before a push', () => {
        expect(read('.githooks/pre-push')).toContain('npm run verify -- --skip-e2e');
    });
});
