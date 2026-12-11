// Starts the release binary on port 8787, as the browser tests do, for the tools that audit or photograph the page.
import { spawn } from 'node:child_process';

const HOST = '127.0.0.1';
const PORT = '8787';
export const ORIGIN = `http://${HOST}:${PORT}`;
// The framework prints this, with the address, only once its own listener is bound there, so it proves the audited
// address is the spawned binary's, whatever SERVER_HOST the caller's environment sets.
const BOUND = `Server running at \`${ORIGIN}\``;

const answers = async () => {
    try {
        return (await fetch(`${ORIGIN}/up`)).ok;
    } catch {
        return false;
    }
};

/**
 * Starts `target/release/dont-text-them` and resolves, with a function that stops it, once the binary itself says it
 * has bound the audited address. It refuses to start when something already answers there, and fails as soon as the binary cannot
 * start or exits, so a check never runs against another server.
 */
export async function startReleaseServer() {
    if (await answers()) {
        throw new Error(`something already answers on ${ORIGIN}; stop it first`);
    }

    const server = spawn('./target/release/dont-text-them', {
        // The screenshot drives the game through the test hooks, which a server offers only when started for them.
        env: { ...process.env, SERVER_HOST: HOST, SERVER_PORT: PORT, LOG_LEVEL: 'warn', TEST_HOOKS: 'true' },
        stdio: ['ignore', 'inherit', 'pipe'],
    });
    const stop = () => server.kill();

    try {
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`the server did not bind ${ORIGIN} in 15 s`)), 15_000);
            const fail = (message) => {
                clearTimeout(timer);
                reject(new Error(message));
            };
            let printed = '';
            server.stderr.on('data', (chunk) => {
                process.stderr.write(chunk);
                printed += chunk;
                if (printed.includes(BOUND)) {
                    clearTimeout(timer);
                    resolve();
                }
            });
            server.on('error', (error) => fail(`the server could not start: ${error.message}`));
            server.on('exit', (code, signal) => fail(`the server exited early (${signal ?? `code ${code}`})`));
        });
    } catch (error) {
        stop();
        throw error;
    }

    return stop;
}
