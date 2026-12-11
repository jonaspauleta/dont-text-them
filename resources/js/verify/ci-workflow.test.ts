import { describe, expect, it } from 'vite-plus/test';

import { workflowProblems } from '../../../tools/ci-workflow.ts';

const COMMANDS = ['cargo fmt --check', 'npm test'];

/** A workflow that runs both commands, with `extra` lines added to the step that runs `cargo fmt --check`. */
function workflow({ job = '', step = '', top = '' }: { job?: string; step?: string; top?: string } = {}): string {
    return [
        'name: CI',
        'on:',
        '    push:',
        '        branches: [main]',
        '    pull_request:',
        top,
        'jobs:',
        '    rust:',
        '        runs-on: ubuntu-latest',
        job,
        '        steps:',
        '            - uses: actions/checkout@v7',
        '            - name: Rust format',
        '              run: cargo fmt --check',
        step,
        '            - name: Unit tests',
        '              run: npm test',
    ]
        .filter((line) => line !== '')
        .join('\n');
}

describe('a workflow that runs every command and cannot skip or forgive one', () => {
    it('has no problems', () => {
        expect(workflowProblems(workflow(), COMMANDS)).toEqual([]);
    });

    it('is rejected when a command has no step', () => {
        expect(workflowProblems(workflow(), [...COMMANDS, 'npm run types:check'])).toEqual([
            'no step runs "npm run types:check"',
        ]);
    });

    it('is rejected when a step only runs a command among others or after a fallback', () => {
        const text = workflow().replace('run: npm test', 'run: npm test || true');

        expect(workflowProblems(text, COMMANDS)).toEqual(['no step runs "npm test"']);
    });

    it.each([
        ['a step condition', { step: '              if: false' }, /"cargo fmt --check" has a step condition/],
        [
            'a step that may fail',
            { step: '              continue-on-error: true' },
            /"cargo fmt --check" may fail without failing the job/,
        ],
        [
            'a step that may fail by expression',
            { step: "              continue-on-error: ${{ github.ref == 'refs/heads/x' }}" },
            /"cargo fmt --check" may fail without failing the job/,
        ],
        ['another shell', { step: '              shell: bash {0}' }, /"cargo fmt --check" sets its own shell/],
        ['a job condition', { job: '        if: false' }, /job "rust" has a condition/],
        [
            'a job that may fail',
            { job: '        continue-on-error: true' },
            /job "rust" may fail without failing the run/,
        ],
        [
            'a shell set for the job',
            { job: '        defaults:\n            run:\n                shell: sh {0}' },
            /job "rust" sets its own shell/,
        ],
        [
            'a shell set for the workflow',
            { top: 'defaults:\n    run:\n        shell: sh {0}' },
            /the workflow sets its own shell/,
        ],
    ])('is rejected for %s', (_, parts, problem) => {
        const problems = workflowProblems(workflow(parts), COMMANDS);

        expect(problems.length).toBeGreaterThan(0);
        expect(problems.join('\n')).toMatch(problem);
    });

    it('is rejected when a step is written in flow style with a condition', () => {
        const text = workflow().replace(
            '            - name: Rust format\n              run: cargo fmt --check',
            '            - {name: Rust format, run: cargo fmt --check, if: false}',
        );

        expect(workflowProblems(text, COMMANDS).join('\n')).toMatch(/has a step condition/);
    });

    it('allows a condition on a step that runs no command', () => {
        const text = workflow({ step: '            - if: failure()\n              uses: actions/upload-artifact@v7' });

        expect(workflowProblems(text, COMMANDS)).toEqual([]);
    });

    it('is rejected when it does not run for pull requests', () => {
        const text = workflow().replace('    pull_request:\n', '');

        expect(workflowProblems(text, COMMANDS)).toEqual(['the workflow does not run for pull requests']);
    });

    /** The workflow with a job `setup` that `rust` needs through `middle`, `setup` carrying `setup` lines. */
    const chained = (setup: string) =>
        workflow({ job: '        needs: middle' }).replace(
            'jobs:\n',
            [
                'jobs:',
                '    setup:',
                '        runs-on: ubuntu-latest',
                setup,
                '        steps:',
                '            - run: echo ready',
                '    middle:',
                '        runs-on: ubuntu-latest',
                '        needs: [setup]',
                '        steps:',
                '            - run: echo ready',
                '',
            ]
                .filter((line) => line !== '')
                .join('\n') + '\n',
        );

    it('allows a job to need others that always run', () => {
        expect(workflowProblems(chained(''), COMMANDS)).toEqual([]);
    });

    it.each([
        ['a condition', "        if: github.event_name == 'push'", /job "rust" needs "setup", which has a condition/],
        [
            'a failure it may forgive',
            '        continue-on-error: true',
            /job "rust" needs "setup", which may fail without failing the run/,
        ],
    ])('is rejected when a job it needs, however far back, has %s', (_, setup, problem) => {
        expect(workflowProblems(chained(setup), COMMANDS).join('\n')).toMatch(problem);
    });

    it('is rejected when the same text is not a workflow', () => {
        expect(workflowProblems('jobs: 3', COMMANDS)).toContain('the workflow has no jobs');
    });
});
