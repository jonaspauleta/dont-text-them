import type Echo from 'laravel-echo';
import { expect, it } from 'vite-plus/test';

import type { Boss } from './api.ts';
import { CONNECT_MS, openBossSocket } from './socket.ts';
import { boss, settle, testWallClock } from './test-helpers.ts';

/** Enough of Echo to watch what the socket does with it: the connection's state, the channel and the listeners. */
function fakeEcho() {
    const bound = new Map<string, (data?: unknown) => void>();
    const echo = {
        state: 'connecting',
        listening: [] as string[],
        left: [] as string[],
        disconnected: false,
        /** What the socket does with a broadcast, once it listens. */
        boss: null as ((boss: Boss) => void) | null,
        change(current: string) {
            echo.state = current;
            bound.get('state_change')?.({ current });
        },
        fail: () => bound.get('error')?.(),
        connector: {
            pusher: {
                connection: {
                    get state() {
                        return echo.state;
                    },
                    bind: (event: string, callback: (data?: unknown) => void) => void bound.set(event, callback),
                },
            },
        },
        channel: (name: string) => ({
            listen(event: string, callback: (boss: Boss) => void) {
                echo.listening.push(`${name} ${event}`);
                echo.boss = callback;
            },
        }),
        leaveChannel: (name: string) => void echo.left.push(name),
        disconnect: () => void (echo.disconnected = true),
    };

    return { echo, connect: () => Promise.resolve(echo as unknown as Echo<'reverb'>) };
}

const open = (connect: () => Promise<Echo<'reverb'> | null>) => {
    const clock = testWallClock('2026-12-11T01:30:00Z');
    const heard: Boss[] = [];
    let downs = 0;
    const close = openBossSocket(60, { onBoss: (b) => heard.push(b), onDown: () => (downs += 1) }, clock, connect);

    return { clock, heard, close, downs: () => downs };
};

it('goes straight down when the build has no Reverb', async () => {
    const socket = open(() => Promise.resolve(null));
    await settle();

    expect(socket.downs()).toBe(1);
});

it('listens for the band’s boss on its channel', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    await settle();
    echo.change('connected');
    echo.boss!(boss(390, 10));

    expect(echo.listening).toEqual(['uup.60 UupHealth']);
    expect(socket.heard).toEqual([boss(390, 10)]);
    socket.clock.advance(10 * CONNECT_MS);
    expect(socket.downs()).toBe(0);
});

it('goes down, and closes, when the connection is refused, fails or drops', async () => {
    for (const end of ['unavailable', 'failed', 'disconnected', 'error']) {
        const { echo, connect } = fakeEcho();
        const socket = open(connect);
        await settle();
        echo.change('connected');
        if (end === 'error') echo.fail();
        else echo.change(end);

        expect(socket.downs(), end).toBe(1);
        expect(echo.left, end).toEqual(['uup.60']);
        expect(echo.disconnected, end).toBe(true);
    }
});

it('goes down when it has not connected in time', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    await settle();

    socket.clock.advance(CONNECT_MS);

    expect(socket.downs()).toBe(1);
    expect(echo.disconnected).toBe(true);
});

it('disconnects when closed, without going down, even before it has connected', async () => {
    const { echo, connect } = fakeEcho();
    const socket = open(connect);
    socket.close();
    await settle();

    expect(echo.disconnected).toBe(true);
    expect(socket.downs()).toBe(0);
});
