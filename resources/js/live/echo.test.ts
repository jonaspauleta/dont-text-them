import { expect, it } from 'vite-plus/test';

import { pageScoped, rememberInMemory } from './echo.ts';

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

it('opens the page’s connection once, however many fights ask for it', async () => {
    let opened = 0;
    const connect = pageScoped(async () => ++opened);

    expect(await Promise.all([connect(), connect()])).toEqual([1, 1]);
    expect(await connect()).toBe(1);
    expect(opened).toBe(1);
});

it('tries again after a connection could not be opened', async () => {
    let tries = 0;
    const connect = pageScoped(async () => {
        if (++tries === 1) throw new Error('chunk did not come');

        return tries;
    });

    await expect(connect()).rejects.toThrow('chunk did not come');
    expect(await connect()).toBe(2);
});
