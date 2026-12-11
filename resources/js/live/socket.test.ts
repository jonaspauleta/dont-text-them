import type Echo from 'laravel-echo';
import { expect, it } from 'vite-plus/test';

import type { Boss } from './api.ts';
import { CONNECT_MS, openBossSocket } from './socket.ts';
import { boss, settle, testWallClock } from './test-helpers.ts';

/**
 * Enough of Echo to watch what the socket does with it: the connection's state and what is bound to it, the channels and
 * their listeners. One of these is the page's one connection, which every fight is handed.
 */
function fakeEcho(state = 'connecting') {
    const bound = new Map<string, Set<(data?: unknown) => void>>();
    const listeners = new Map<string, Set<(boss: Boss) => void>>();
    const subscribed = new Map<string, () => void>();
    const echo = {
        state,
        left: [] as string[],
        disconnects: 0,
        connects: 0,
        /** How many callbacks are bound to the connection and the channels now. */
        bound: () => [...bound.values()].reduce((sum, set) => sum + set.size, 0),
        listening: (name: string) => listeners.get(name)?.size ?? 0,
        change(current: string) {
            echo.state = current;
            bound.get('state_change')?.forEach((callback) => callback({ current }));
        },
        fail: () => bound.get('error')?.forEach((callback) => callback()),
        /** What the socket does with a broadcast on `name`, once it listens. */
        broadcast: (name: string, boss: Boss) => listeners.get(name)?.forEach((callback) => callback(boss)),
        /** The server accepts the subscription to `name`. */
        subscribe: (name: string) => subscribed.get(name)?.(),
        connector: {
            pusher: {
                connect: () => void (echo.connects += 1),
                connection: {
                    get state() {
                        return echo.state;
                    },
                    bind: (event: string, callback: (data?: unknown) => void) =>
                        void bound.set(event, (bound.get(event) ?? new Set()).add(callback)),
                    unbind: (event: string, callback: (data?: unknown) => void) =>
                        void bound.get(event)?.delete(callback),
                },
            },
        },
        channel: (name: string) => {
            const channel = {
                listen(event: string, callback: (boss: Boss) => void) {
                    listeners.set(name, (listeners.get(name) ?? new Set()).add(callback));
                    return channel;
                },
                stopListening(event: string, callback: (boss: Boss) => void) {
                    listeners.get(name)?.delete(callback);
                    return channel;
                },
                subscribed(callback: () => void) {
                    subscribed.set(name, callback);
                    return channel;
                },
            };

            return channel;
        },
        leaveChannel: (name: string) => void echo.left.push(name),
        disconnect: () => void (echo.disconnects += 1),
    };

    return { echo, connect: () => Promise.resolve(echo as unknown as Echo<'reverb'>) };
}

const open = (connect: () => Promise<Echo<'reverb'> | null>, offset = 60) => {
    const clock = testWallClock('2026-12-11T01:30:00Z');
    const heard: Boss[] = [];
    let downs = 0;
    let lives = 0;
    const close = openBossSocket(
        offset,
        { onBoss: (b) => heard.push(b), onLive: () => (lives += 1), onDown: () => (downs += 1) },
        clock,
        connect,
    );

    return { clock, heard, close, downs: () => downs, lives: () => lives };
};

it('goes straight down when the build has no Reverb', async () => {
    const socket = open(() => Promise.resolve(null));
    await settle();

    expect(socket.downs()).toBe(1);
});

it('listens for the band’s boss on its channel, and is live once the channel is subscribed', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    await settle();
    echo.change('connected');
    expect(socket.lives()).toBe(0);

    echo.subscribe('uup.60');
    echo.broadcast('uup.60', boss(390, 10));

    expect(socket.lives()).toBe(1);
    expect(socket.heard).toEqual([boss(390, 10)]);
    socket.clock.advance(10 * CONNECT_MS);
    expect(socket.downs()).toBe(0);
});

it('goes down, and leaves, when the connection is refused, fails or drops', async () => {
    for (const end of ['unavailable', 'failed', 'disconnected', 'error']) {
        const { echo, connect } = fakeEcho();
        const socket = open(connect);
        await settle();
        echo.change('connected');
        echo.subscribe('uup.60');
        if (end === 'error') echo.fail();
        else echo.change(end);

        expect(socket.downs(), end).toBe(1);
        expect(echo.left, end).toEqual(['uup.60']);
        expect(echo.bound(), end).toBe(0);
        expect(echo.listening('uup.60'), end).toBe(0);
        expect(echo.disconnects, end).toBe(1);
    }
});

it('goes down when the channel is not subscribed in time, even if the connection is up', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    await settle();
    echo.change('connected');

    socket.clock.advance(CONNECT_MS);

    expect(socket.downs()).toBe(1);
    expect(socket.lives()).toBe(0);
    expect(echo.disconnects).toBe(1);
});

it('counts the deadline from the start, so an import that never finishes still ends in polling', async () => {
    const socket = open(() => new Promise(() => {}));

    socket.clock.advance(CONNECT_MS - 1);
    expect(socket.downs()).toBe(0);
    socket.clock.advance(1);

    expect(socket.downs()).toBe(1);
});

it('does not go down again, or on, after the import comes in late', async () => {
    const { echo, connect } = fakeEcho();
    let arrive!: () => void;
    const late = new Promise<void>((resolve) => (arrive = resolve)).then(connect);
    const socket = open(() => late);
    socket.clock.advance(CONNECT_MS);
    arrive();
    await settle();

    expect(socket.downs()).toBe(1);
    expect(echo.bound()).toBe(0);
    expect(echo.listening('uup.60')).toBe(0);
    expect(echo.disconnects).toBe(1);
});

it('leaves a late connection open when another fight is on it', async () => {
    const { echo, connect } = fakeEcho('connected');
    const other = open(connect, 330);
    await settle();
    let arrive!: () => void;
    const late = new Promise<void>((resolve) => (arrive = resolve)).then(connect);
    const socket = open(() => late);
    socket.close();
    arrive();
    await settle();

    expect(echo.disconnects).toBe(0);
    other.close();
    expect(echo.disconnects).toBe(1);
});

it('takes a fight that timed out off the connection once, however often it is closed after', async () => {
    const { echo, connect } = fakeEcho('connected');
    const other = open(connect, 330);
    await settle();
    echo.subscribe('uup.330');
    const timedOut = open(connect);
    await settle();

    timedOut.clock.advance(CONNECT_MS);
    timedOut.close();
    timedOut.close();

    expect(timedOut.downs()).toBe(1);
    expect(echo.disconnects).toBe(0);
    expect(echo.listening('uup.330')).toBe(1);
    other.close();
    expect(echo.disconnects).toBe(1);
});

it('leaves when closed, without going down, even before it has connected', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    socket.close();
    await settle();

    expect(echo.bound()).toBe(0);
    expect(echo.listening('uup.60')).toBe(0);
    expect(socket.downs()).toBe(0);
    expect(echo.disconnects).toBe(1);
});

it('shares the one connection between fights: each leaves its own callbacks, and the last one off closes it', async () => {
    const { echo, connect } = fakeEcho('connected');
    const first = open(connect);
    await settle();
    const second = open(connect, 330);
    await settle();
    echo.subscribe('uup.60');
    echo.subscribe('uup.330');

    first.close();
    expect(echo.left).toEqual(['uup.60']);
    expect(echo.listening('uup.60')).toBe(0);
    expect(echo.listening('uup.330')).toBe(1);
    expect(echo.disconnects).toBe(0);

    second.close();
    expect(echo.left).toEqual(['uup.60', 'uup.330']);
    expect(echo.bound()).toBe(0);
    expect(echo.disconnects).toBe(1);
});

it('connects again for the next fight after the last one closed the connection', async () => {
    const { echo, connect } = fakeEcho('connected');
    const last = open(connect);
    await settle();
    last.close();
    echo.change('disconnected');

    const next = open(connect);
    await settle();
    expect(echo.connects).toBe(1);
    expect(next.downs()).toBe(0);
    echo.change('connected');
    echo.subscribe('uup.60');

    expect(next.lives()).toBe(1);
});
