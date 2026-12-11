// Starts the release binary on port 8787, as the browser tests do, for the tools that audit or photograph the page.
import { spawn } from 'node:child_process';

const PORT = '8787';
export const ORIGIN = `http://127.0.0.1:${PORT}`;

/** Starts `target/release/dont-text-them` and resolves once it answers, with a function that stops it. */
export async function startReleaseServer() {
    const server = spawn('./target/release/dont-text-them', {
        env: { ...process.env, SERVER_PORT: PORT, LOG_LEVEL: 'warn', APP_URL: 'https://donttextthem.lol' },
        stdio: 'inherit',
    });
    const stop = () => server.kill();

    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
        try {
            if ((await fetch(`${ORIGIN}/up`)).ok) {
                return stop;
            }
        } catch {
            // Not listening yet.
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
    }
    stop();
    throw new Error(`the server did not answer on ${ORIGIN}/up`);
}
