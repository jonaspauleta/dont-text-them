// Imported on demand so the WebSocket client stays out of the first-load bundle.
export async function configureLiveEcho(): Promise<void> {
    const { configureEcho } = await import('@laravel/echo-react');

    configureEcho({
        broadcaster: 'reverb',
        namespace: false,
    });
}
