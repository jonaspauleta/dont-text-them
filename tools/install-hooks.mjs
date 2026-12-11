// Usage: runs as the npm "prepare" script, so `npm install` points git at the hooks in .githooks.
// Does nothing outside a git checkout (an unpacked archive, a container image), where there is no hook to run.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('.git')) {
    process.exit(0);
}

const { status } = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
process.exit(status ?? 1);
