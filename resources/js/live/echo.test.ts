import { expect, it } from 'vite-plus/test';

import { rememberInMemory } from './echo.ts';

it('keeps the transport Pusher remembers in memory, never in the browser’s storage', () => {
    const written: string[] = [];
    const browserStorage = new Proxy<Record<string, string>>(
        {},
        { set: (_, key) => (written.push(String(key)), true) },
    );
    const runtime = { getLocalStorage: (): unknown => browserStorage };

    rememberInMemory(runtime);
    (runtime.getLocalStorage() as Record<string, string>).pusherTransportTLS = '{"transport":"ws"}';

    expect(written).toEqual([]);
    expect(runtime.getLocalStorage()).toEqual({ pusherTransportTLS: '{"transport":"ws"}' });
});
