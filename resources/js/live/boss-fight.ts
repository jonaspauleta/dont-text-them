import type { Boss, Echoes, LiveApi } from './api.ts';
import { secondOfHour } from './band.ts';
import { createBatcher } from './batch.ts';
import { echoesBetween } from './echoes.ts';
import { QUIET_BELOW } from './presence.ts';
import { openBossSocket } from './socket.ts';
import type { WallClock } from './wall-clock.ts';

/** With no word of the boss for this long, the fight asks for it. Without a socket, that is polling. */
export const POLL_MS = 10_000;

/** How often the night before's hits are replayed, as they come due. */
export const ECHO_MS = 250;

/** How the fight hears of the boss: its socket, polling while there is none, or nothing when polling fails too. */
export type Link = 'socket' | 'polling' | 'offline';

export interface BossFightView {
    /** The boss as the server last told it, or null before it has. */
    readonly boss: Boss | null;
    /** How many are awake in the band, from the last state. */
    readonly awake: number | null;
    /** Fewer than `QUIET_BELOW` are awake in the band. */
    readonly quiet: boolean;
    /** The night before's hits, replayed while the band is quiet. */
    readonly echoes: Echoes | null;
    /** How many of the night before's hits have been replayed so far. */
    readonly echoed: number;
    readonly link: Link;
    /** The server's line for the last batch it refused for coming too fast, until one goes through. */
    readonly refused: string | null;
    /** The band's hour is over: the server has no boss for it any more. */
    readonly over: boolean;
}

export interface BossFight {
    view: () => BossFightView;
    subscribe: (listener: () => void) => () => void;
    tap: () => void;
    /** Sends the last taps, closes the socket and stops asking. */
    leave: () => void;
}

/**
 * The boss fight's connection to the server: a socket while it lasts, the state whenever the boss has gone unheard for
 * ten seconds, and the visitor's taps in batches.
 */
export function enterBossFight(
    offset: number,
    api: LiveApi,
    clock: WallClock,
    openSocket: typeof openBossSocket = openBossSocket,
): BossFight {
    let view: BossFightView = {
        boss: null,
        awake: null,
        quiet: false,
        echoes: null,
        echoed: 0,
        link: 'socket',
        refused: null,
        over: false,
    };
    const listeners = new Set<() => void>();
    const timers = new Set<number>();
    let heardAt = -Infinity;
    let left = false;

    const update = (change: Partial<BossFightView>) => {
        if (left) return;
        view = { ...view, ...change };
        listeners.forEach((listener) => listener());
    };
    const heard = (boss: Boss) => {
        heardAt = clock.now();
        update({ boss });
    };
    const every = (ms: number, work: () => void) => {
        const handle = clock.setTimeout(() => {
            timers.delete(handle);
            work();
            if (!left) every(ms, work);
        }, ms);
        timers.add(handle);
    };

    const ask = async () => {
        const answer = await api.state(offset);
        // While the socket is up it says how things are. Without it, this answer does.
        const link: Link = view.link === 'socket' ? 'socket' : answer.ok ? 'polling' : 'offline';
        if (!answer.ok) return update({ link });
        const { boss } = answer.value;
        if (boss === null) return update({ link, over: true });
        heardAt = clock.now();
        const quiet = boss.awake < QUIET_BELOW;
        update({ link, boss, awake: boss.awake, quiet, echoes: quiet ? boss.echoes : null });
    };

    let replayedTo = secondOfHour(offset, clock.now());
    const replay = () => {
        const now = secondOfHour(offset, clock.now());
        // A second that went backwards is the next hour, and the night before's hour is over too...
        const due = view.echoes === null || now < replayedTo ? 0 : echoesBetween(view.echoes, replayedTo, now);
        replayedTo = now;
        if (due > 0) update({ echoed: view.echoed + due });
    };

    const close = openSocket(offset, { onBoss: heard, onDown: () => update({ link: 'polling' }) }, clock);
    const batcher = createBatcher(clock, (count) => {
        void api.hits(offset, count).then((answer) => {
            if (answer.ok) {
                heard(answer.value);
                update({ refused: null });
            } else if (answer.status === 429) update({ refused: answer.message ?? null });
            else if (answer.status === 404) update({ over: true });
        });
    });
    void ask();
    every(POLL_MS, () => {
        if (clock.now() - heardAt >= POLL_MS) void ask();
    });
    every(ECHO_MS, replay);

    return {
        view: () => view,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        tap: () => batcher.tap(),
        leave() {
            batcher.stop();
            left = true;
            timers.forEach((handle) => clock.clearTimeout(handle));
            close();
        },
    };
}
