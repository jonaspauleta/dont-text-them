// Usage: npm run verify [-- --skip-e2e]
// Runs every check that CI runs, in order, and stops at the first failure.
//   --skip-e2e  leave out the browser tests and Lighthouse, which need a .env file and Playwright's Chromium
// Exit code: 0 when every step passes, 1 when a step fails, 2 on bad usage.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

import { parseVerifyArgs, runSteps } from './verify-runner.ts';
import { STEPS, selectSteps } from './verify-steps.ts';

let options;
try {
    options = parseVerifyArgs(process.argv.slice(2));
} catch (error) {
    console.error(`${error.message}\nUsage: npm run verify [-- --skip-e2e]`);
    process.exit(2);
}

const outcome = runSteps(selectSteps(STEPS, options), {
    execute: (command) => spawnSync(command, { shell: true, stdio: 'inherit' }),
    hasEnvFile: existsSync('.env'),
    now: Date.now,
    log: console.log,
});

process.exit(outcome.failure === undefined ? 0 : 1);
