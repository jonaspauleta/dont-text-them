import type { Boss } from './api.ts';
import { connectLiveEcho } from './echo.ts';
import type { WallClock } from './wall-clock.ts';

/** A socket that has not connected in this long has failed. */
export const CONNECT_MS = 5000;

export interface SocketHandlers {
    /** The band's boss, as broadcast (`UupHealth` in `src/events/mod.rs`). */
    onBoss: (boss: Boss) => void;
    /** The socket is gone for good: not configured, refused because the cluster is full, or broken. */
    onDown: () => void;
}

/** Pusher's connection states that mean the socket is not coming (back) by itself. */
const GONE = new Set(['unavailable', 'failed', 'disconnected']);

/** Opens a socket to the band's channel, `uup.{offset}`. Returns what closes it. */
export function openBossSocket(
    offset: number,
    { onBoss, onDown }: SocketHandlers,
    clock: WallClock,
    connect: typeof connectLiveEcho = connectLiveEcho,
): () => void {
    let closed = false;
    let disconnect = () => {};
    let deadline = 0;

    const close = () => {
        closed = true;
        clock.clearTimeout(deadline);
        disconnect();
    };
    const down = () => {
        if (closed) return;
        close();
        onDown();
    };

    connect().then((echo) => {
        if (echo === null) return down();
        disconnect = () => {
            echo.leaveChannel(`uup.${offset}`);
            echo.disconnect();
        };
        if (closed) return disconnect();

        const connection = echo.connector.pusher.connection;
        connection.bind('state_change', ({ current }: { current: string }) => {
            if (current === 'connected') clock.clearTimeout(deadline);
            if (GONE.has(current)) down();
        });
        connection.bind('error', down);
        echo.channel(`uup.${offset}`).listen('UupHealth', onBoss);
        deadline = clock.setTimeout(() => {
            if (connection.state !== 'connected') down();
        }, CONNECT_MS);
    }, down);

    return close;
}
