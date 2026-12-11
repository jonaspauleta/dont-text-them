import type Echo from 'laravel-echo';

/** The part of Pusher's runtime that decides where it keeps what it remembers between connections. */
interface PusherRuntime {
    getLocalStorage: () => unknown;
}

/**
 * Wraps `open` so it runs once, and every ask gets that one answer. An `open` that fails is forgotten, so the next ask tries
 * again.
 */
export function pageScoped<T>(open: () => Promise<T>): () => Promise<T> {
    let opened: Promise<T> | null = null;

    return () =>
        (opened ??= open().catch((error: unknown) => {
            opened = null;
            throw error;
        }));
}

async function openLiveEcho(): Promise<Echo<'reverb'> | null> {
    if (!import.meta.env.VITE_REVERB_APP_KEY) return null;
    const [{ configureEcho, echo }, { default: Pusher }] = await Promise.all([
        import('@laravel/echo-react'),
        import('pusher-js'),
    ]);

    rememberInMemory(Pusher.Runtime);
    configureEcho({ broadcaster: 'reverb', namespace: false });

    return echo<'reverb'>();
}

/**
 * The page's connection to Reverb, the same one for every boss fight (each `configureEcho` makes a new client, and Pusher
 * keeps every client it made), or null when the build had no `VITE_REVERB_APP_KEY`: managed Reverb is not attached.
 * Imported on demand so the WebSocket client stays out of the first-load bundle. The boss fight is the only screen that
 * opens one.
 */
export const connectLiveEcho = pageScoped(openLiveEcho);

/**
 * Pusher keeps the transport that last connected in localStorage. The page writes nothing there, so Pusher keeps it in
 * this page load's memory instead.
 */
export function rememberInMemory(runtime: PusherRuntime): void {
    const remembered: Record<string, string> = {};

    runtime.getLocalStorage = () => remembered;
}
