import type Echo from 'laravel-echo';

/** The part of Pusher's runtime that decides where it keeps what it remembers between connections. */
interface PusherRuntime {
    getLocalStorage: () => unknown;
}

/**
 * A new Echo connection to Reverb, or null when the build had no `VITE_REVERB_APP_KEY`: managed Reverb is not attached.
 * Imported on demand so the WebSocket client stays out of the first-load bundle. The boss fight is the only screen that
 * opens one.
 */
export async function connectLiveEcho(): Promise<Echo<'reverb'> | null> {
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
 * Pusher keeps the transport that last connected in localStorage. The page writes nothing there, so Pusher keeps it in
 * this page load's memory instead.
 */
export function rememberInMemory(runtime: PusherRuntime): void {
    const remembered: Record<string, string> = {};

    runtime.getLocalStorage = () => remembered;
}
