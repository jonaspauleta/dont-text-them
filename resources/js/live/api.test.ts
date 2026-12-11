import { afterEach, expect, it, vi } from 'vite-plus/test';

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
    await api.resisted('0123456789abcdef');
    await api.hits('0123456789abcdef', -60, 4);

    expect(sent).toEqual([
        { url: '/api/live/beat', method: 'POST', body: { id: '0123456789abcdef', offset: -330 } },
        { url: '/api/live/state?offset=345', method: 'GET', body: null },
        { url: '/api/live/resisted', method: 'POST', body: { id: '0123456789abcdef' } },
        { url: '/api/live/uup/-60/hits', method: 'POST', body: { id: '0123456789abcdef', count: 4 } },
    ]);
});

it('answers with the body, the refusal line, or nothing', async () => {
    expect(await createApi(respond(200, { awake: 3 })).beat('0123456789abcdef', 0)).toEqual({
        ok: true,
        value: { awake: 3 },
    });
    expect(await createApi(respond(429, { message: 'Slow down.' })).hits('0123456789abcdef', 0, 1)).toEqual({
        ok: false,
        status: 429,
        message: 'Slow down.',
    });
    expect(await createApi(respond(404, { message: 404 })).hits('0123456789abcdef', 0, 1)).toEqual({
        ok: false,
        status: 404,
        message: undefined,
    });
    expect(await createApi(() => Promise.reject(new TypeError('offline'))).resisted('0123456789abcdef')).toEqual({
        ok: false,
    });
});

it('treats a body that is not what the endpoint sends as no answer', async () => {
    const html = () => Promise.resolve(new Response('<!doctype html><p>Hold on.</p>', { status: 200 }));
    expect(await createApi(html).beat('0123456789abcdef', 0)).toEqual({ ok: false, status: 200 });
    expect(await createApi(respond(200, { awake: '3' })).beat('0123456789abcdef', 0)).toEqual({
        ok: false,
        status: 200,
    });
    expect(await createApi(respond(200, { awake: 3 })).state(0)).toEqual({ ok: false, status: 200 });
    expect(await createApi(respond(200, { awake: 3, resisted: 1, boss: { offset: 60 } })).state(60)).toEqual({
        ok: false,
        status: 200,
    });
    expect(await createApi(respond(200, { health: 397 })).hits('0123456789abcdef', 60, 3)).toEqual({
        ok: false,
        status: 200,
    });
    expect(await createApi(respond(200, null)).resisted('0123456789abcdef')).toEqual({ ok: false, status: 200 });
});

it('reads a whole state, the boss and its echoes included', async () => {
    const boss = { offset: 330, generation: 1_796_922_000_000, health: 390, max_health: 400, hits: 10 };
    const state = { awake: 3, resisted: 1, boss: { ...boss, awake: 2, echoes: { total: 7, hits: [[870, 7]] } } };

    expect(await createApi(respond(200, state)).state(330)).toEqual({ ok: true, value: state });
    expect(await createApi(respond(200, { ...state, boss: null })).state(330)).toEqual({
        ok: true,
        value: { ...state, boss: null },
    });
    const halfAnEcho = { ...state, boss: { ...state.boss, echoes: { total: 7, hits: [[870]] } } };
    expect(await createApi(respond(200, halfAnEcho)).state(330)).toEqual({ ok: false, status: 200 });
    expect(await createApi(respond(200, boss)).hits('0123456789abcdef', 330, 10)).toEqual({ ok: true, value: boss });
});

const original = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')!;
afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(AbortSignal, 'timeout', original);
});

/** An older in-app browser: the signal exists, its static `timeout` does not. */
const withoutAbortSignalTimeout = () =>
    Object.defineProperty(AbortSignal, 'timeout', { value: undefined, configurable: true });

it('asks in a browser that has no AbortSignal.timeout, and clears its timer once it is answered', async () => {
    vi.useFakeTimers();
    withoutAbortSignalTimeout();

    expect(await createApi(respond(200, { awake: 3 })).beat('0123456789abcdef', 0)).toEqual({
        ok: true,
        value: { awake: 3 },
    });
    expect(vi.getTimerCount()).toBe(0);
});

it('gives up on a call that has not answered in 5 seconds', async () => {
    vi.useFakeTimers();
    withoutAbortSignalTimeout();
    const hangs = (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
            init!.signal!.addEventListener('abort', () => reject(new DOMException('Timed out.', 'TimeoutError'))),
        );
    const answer = createApi(hangs).state(0);

    await vi.advanceTimersByTimeAsync(4999);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);

    expect(await answer).toEqual({ ok: false });
});
