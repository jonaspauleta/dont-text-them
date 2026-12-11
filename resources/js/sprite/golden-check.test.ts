import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import golden from '../../../tests/golden/sprites.json' with { type: 'json' };

const SCRIPT = resolve('tools/golden-check.mjs');

let repo: string;

const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd: repo });
const writeGolden = (changes: Partial<typeof golden>) =>
    writeFileSync(join(repo, 'tests/golden/sprites.json'), JSON.stringify({ ...golden, ...changes }));
const check = (base: string) => spawnSync('node', [SCRIPT, base], { cwd: repo, encoding: 'utf8' });

describe('npm run golden:check against the pull request base', () => {
    beforeEach(() => {
        repo = mkdtempSync(join(tmpdir(), 'golden-check-'));
        git('init', '--quiet', '--initial-branch=main');
        mkdirSync(join(repo, 'tests/golden'), { recursive: true });
        writeGolden({});
        git('add', '.');
        git('commit', '--quiet', '-m', 'base');
        git('checkout', '--quiet', '-b', 'change');
    });

    afterEach(() => rmSync(repo, { recursive: true, force: true }));

    it('passes when the golden file is the base file', () => {
        expect(check('main').status).toBe(0);
    });

    it('fails when the sprites changed and the version did not', () => {
        writeGolden({ allSpritesSha256: '0'.repeat(64) });

        const { status, stderr } = check('main');

        expect(status).toBe(1);
        expect(stderr).toMatch(/Raise version in resources\/data\/sprite.json/);
    });

    it('fails when the version went down', () => {
        writeGolden({ version: golden.version - 1 });

        expect(check('main').status).toBe(1);
    });

    it('passes when the sprites changed with a higher version', () => {
        writeGolden({ version: golden.version + 1, allSpritesSha256: '0'.repeat(64) });

        expect(check('main').status).toBe(0);
    });

    it('passes when the base has no golden file yet', () => {
        git('rm', '--quiet', '-r', 'tests');
        git('commit', '--quiet', '-m', 'remove');
        mkdirSync(join(repo, 'tests/golden'), { recursive: true });
        writeGolden({});

        expect(check('HEAD').status).toBe(0);
    });

    it('fails when the golden file is gone from a branch whose base has it', () => {
        rmSync(join(repo, 'tests'), { recursive: true });

        expect(check('main').status).toBe(1);
    });

    it('stops, rather than passing, when the base cannot be read', () => {
        const { status, stderr } = check('origin/nowhere');

        expect(status).toBe(2);
        expect(stderr).toMatch(/origin\/nowhere/);
    });

    it('asks for the base when it is not given', () => {
        const { status, stderr } = spawnSync('node', [SCRIPT], { cwd: repo, encoding: 'utf8' });

        expect(status).toBe(2);
        expect(stderr).toMatch(/Usage: npm run golden:check/);
    });
});
