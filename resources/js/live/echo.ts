import type Echo from 'laravel-echo';

/**
 * A new Echo connection to Reverb, or null when the build had no `VITE_REVERB_APP_KEY`: managed Reverb is not attached.
 * Imported on demand so the WebSocket client stays out of the first-load bundle. The boss fight is the only screen that
 * opens one.
 */
export async function connectLiveEcho(): Promise<Echo<'reverb'> | null> {
    if (!import.meta.env.VITE_REVERB_APP_KEY) return null;
    const { configureEcho, echo } = await import('@laravel/echo-react');

    configureEcho({ broadcaster: 'reverb', namespace: false });

    return echo<'reverb'>();
}
