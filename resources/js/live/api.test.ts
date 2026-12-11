import { expect, it } from 'vite-plus/test';

import { createApi } from './api.ts';

const respond = (status: number, body: unknown) => () =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

it('sends each call to its endpoint', async () => {
    const sent: { url: string; method: string; body: unknown }[] = [];
    const api = createApi((input, init) => {
        sent.push({
            url: input as string,
            method: init!.method!,
            body: init!.body ? JSON.parse(init!.body as string) : null,
        });

        return respond(200, {})();
    });

    await api.beat('0123456789abcdef', -330);
    await api.state(345);
    await api.resisted();
    await api.hits(-60, 4);

    expect(sent).toEqual([
        { url: '/api/live/beat', method: 'POST', body: { id: '0123456789abcdef', offset: -330 } },
        { url: '/api/live/state?offset=345', method: 'GET', body: null },
        { url: '/api/live/resisted', method: 'POST', body: {} },
        { url: '/api/live/uup/-60/hits', method: 'POST', body: { count: 4 } },
    ]);
});

it('answers with the body, the refusal line, or nothing', async () => {
    expect(await createApi(respond(200, { awake: 3 })).beat('0123456789abcdef', 0)).toEqual({
        ok: true,
        value: { awake: 3 },
    });
    expect(await createApi(respond(429, { message: 'Slow down.' })).hits(0, 1)).toEqual({
        ok: false,
        status: 429,
        message: 'Slow down.',
    });
    expect(await createApi(respond(404, { message: 404 })).hits(0, 1)).toEqual({
        ok: false,
        status: 404,
        message: undefined,
    });
    expect(await createApi(() => Promise.reject(new TypeError('offline'))).resisted()).toEqual({ ok: false });
});
