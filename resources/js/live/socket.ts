import type Echo from 'laravel-echo';

import type { Boss } from './api.ts';
import { connectLiveEcho } from './echo.ts';
import type { WallClock } from './wall-clock.ts';

/** A socket that is not subscribed to its channel in this long has failed. */
export const CONNECT_MS = 5000;

export interface SocketHandlers {
    /** The band's boss, as broadcast (`UupHealth` in `src/events/mod.rs`). */
    onBoss: (boss: Boss) => void;
    /** The channel is subscribed: the server will send the boss here. */
    onLive: () => void;
    /** The socket is gone for good: not configured, refused because the cluster is full, or broken. */
    onDown: () => void;
}

/** Pusher's connection states that mean the socket is not coming (back) by itself. */
const GONE = new Set(['unavailable', 'failed', 'disconnected']);

/** How many fights are on each connection, so the last one to leave can close it. */
const fights = new WeakMap<object, number>();

/**
 * Opens a socket to the band's channel, `uup.{offset}`, on the page's one connection. It is live once the channel is
 * subscribed, and down if that takes longer than `CONNECT_MS` from now, import and all. Returns what leaves the channel,
 * unbinds this fight's callbacks, and closes the connection when no other fight is on it. A fight leaves once, however
 * it ends.
 */
export function openBossSocket(
    offset: number,
    { onBoss, onLive, onDown }: SocketHandlers,
    clock: WallClock,
    connect: typeof connectLiveEcho = connectLiveEcho,
): () => void {
    let closed = false;
    let leave = () => {};

    const close = () => {
        if (closed) return;
        closed = true;
        clock.clearTimeout(deadline);
        leave();
    };
    const down = () => {
        if (closed) return;
        close();
        onDown();
    };
    const deadline = clock.setTimeout(down, CONNECT_MS);

    connect().then((echo) => {
        if (echo === null) return down();
        // The import came after the fight ended. Opening it may have connected, and no fight is left to close that.
        if (closed) {
            if ((fights.get(echo) ?? 0) === 0) echo.disconnect();
            return;
        }
        leave = join(echo, offset, {
            onBoss,
            onLive: () => {
                clock.clearTimeout(deadline);
                onLive();
            },
            onDown: down,
        });
    }, down);

    return close;
}

/** Puts one fight on the connection, and returns what takes it off again. */
function join(echo: Echo<'reverb'>, offset: number, { onBoss, onLive, onDown }: SocketHandlers): () => void {
    const name = `uup.${offset}`;
    const { pusher } = echo.connector;
    const { connection } = pusher;
    const changed = ({ current }: { current: string }) => {
        if (GONE.has(current)) onDown();
    };

    fights.set(echo, (fights.get(echo) ?? 0) + 1);
    // The last fight to leave closed the connection, and this one opens it again.
    if (connection.state === 'disconnected') pusher.connect();
    connection.bind('state_change', changed);
    connection.bind('error', onDown);
    echo.channel(name).listen('UupHealth', onBoss).subscribed(onLive);

    return () => {
        connection.unbind('state_change', changed);
        connection.unbind('error', onDown);
        echo.channel(name).stopListening('UupHealth', onBoss);
        echo.leaveChannel(name);
        const left = fights.get(echo)! - 1;
        fights.set(echo, left);
        if (left === 0) echo.disconnect();
    };
}
