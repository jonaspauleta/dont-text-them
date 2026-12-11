// Usage: npm run verify [-- --skip-e2e]
// Runs every check that CI runs, in order, and stops at the first failure.
//   --skip-e2e  leave out the browser tests, which need a .env file and Playwright's Chromium
// Exit code: 0 when every step passes, 1 when a step fails, 2 on bad usage or a missing prerequisite.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { STEPS, heading, missingPrerequisites, selectSteps, summary } from './verify-steps.ts';

const USAGE = 'Usage: npm run verify [-- --skip-e2e]';

let skipE2e;
try {
    const { values } = parseArgs({ options: { 'skip-e2e': { type: 'boolean', default: false } }, strict: true });
    skipE2e = values['skip-e2e'];
} catch (error) {
    console.error(`${error.message}\n${USAGE}`);
    process.exit(2);
}

const steps = selectSteps(STEPS, { skipE2e });
const prerequisite = missingPrerequisites(steps, { hasEnvFile: existsSync('.env') });
if (prerequisite !== null) {
    console.error(prerequisite);
    process.exit(2);
}

const startedAt = Date.now();
let failure;

for (const [index, step] of steps.entries()) {
    console.log(`\n${heading(index, steps.length, step)}`);

    const { status } = spawnSync(step.command, { shell: true, stdio: 'inherit' });
    if (status !== 0) {
        failure = { index, step, exitCode: status };
        break;
    }
}

const outcome = { total: steps.length, elapsedMs: Date.now() - startedAt, failure };
console.log(`\n${summary(outcome)}`);
process.exit(failure === undefined ? 0 : 1);
