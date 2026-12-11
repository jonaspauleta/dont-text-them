// Starts the release binary on port 8787, as the browser tests do, for the tools that audit or photograph the page.
import { spawn } from 'node:child_process';

const PORT = '8787';
export const ORIGIN = `http://127.0.0.1:${PORT}`;

const answers = async () => {
    try {
        return (await fetch(`${ORIGIN}/up`)).ok;
    } catch {
        return false;
    }
};

/**
 * Starts `target/release/dont-text-them` and resolves once it answers, with a function that stops it. It refuses to
 * start when something already answers on the port, and fails as soon as the binary cannot start or exits, so a check
 * never runs against another server.
 */
export async function startReleaseServer() {
    if (await answers()) {
        throw new Error(`something already answers on ${ORIGIN}; stop it first`);
    }

    const server = spawn('./target/release/dont-text-them', {
        env: { ...process.env, SERVER_PORT: PORT, LOG_LEVEL: 'warn' },
        stdio: 'inherit',
    });
    let failure = null;
    server.on('error', (error) => (failure ??= `the server could not start: ${error.message}`));
    server.on('exit', (code, signal) => (failure ??= `the server exited early (${signal ?? `code ${code}`})`));
    const stop = () => server.kill();

    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && failure === null) {
        if (await answers()) {
            if (failure === null) return stop;
            break;
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
    }
    stop();
    throw new Error(failure ?? `the server did not answer on ${ORIGIN}/up`);
}
