import type { Boss, Echoes, LiveApi } from './api.ts';
import { secondOfHour } from './band.ts';
import { createBatcher } from './batch.ts';
import { echoesBetween } from './echoes.ts';
import { QUIET_BELOW } from './presence.ts';
import { openBossSocket } from './socket.ts';
import type { WallClock } from './wall-clock.ts';

/**
 * How often the fight asks for the state, whatever the socket says: the socket carries only the boss, and without it this
 * is the fight's polling.
 */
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
    /**
     * The last batch of taps got no answer, so how many of them landed is not known until a newer batch is answered or a
     * state asked for after the failure comes back.
     */
    readonly unconfirmed: boolean;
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

/** Before the fight has heard from the server. */
export const ENTERING: BossFightView = {
    boss: null,
    awake: null,
    quiet: false,
    echoes: null,
    echoed: 0,
    link: 'polling',
    refused: null,
    unconfirmed: false,
    over: false,
};

/**
 * The boss fight's connection to the server: a socket while it lasts, the state every ten seconds, and the visitor's
 * taps in batches. The boss comes from all three, so an answer that left the server before one already shown is
 * dropped: the hits only ever grow within a boss's life, and a boss born later (the next night's, or one the server's
 * cache lost and began again) replaces it. The taps go with `page`, the id the page's beats carry: the server holds each
 * page to its own pace.
 */
export function enterBossFight(
    offset: number,
    page: string,
    api: LiveApi,
    clock: WallClock,
    openSocket: typeof openBossSocket = openBossSocket,
): BossFight {
    let view = ENTERING;
    const listeners = new Set<() => void>();
    const timers = new Set<number>();
    let left = false;

    const update = (change: Partial<BossFightView>) => {
        if (left) return;
        view = { ...view, ...change };
        listeners.forEach((listener) => listener());
    };
    const newer = (boss: Boss) =>
        view.boss === null ||
        boss.generation > view.boss.generation ||
        (boss.generation === view.boss.generation && boss.hits >= view.boss.hits);
    const heard = (boss: Boss) => {
        if (newer(boss)) update({ boss });
    };
    const every = (ms: number, work: () => void) => {
        const handle = clock.setTimeout(() => {
            timers.delete(handle);
            work();
            if (!left) every(ms, work);
        }, ms);
        timers.add(handle);
    };

    // Every request to the server takes the next number, so an answer can tell whether it left after a batch failed.
    let sent = 0;
    let warnedAt = 0;
    let lastBatchAnswered = 0;

    const ask = async () => {
        const asked = ++sent;
        const answer = await api.state(offset);
        // While the socket is up it says how things are. Without it, this answer does.
        const link: Link = view.link === 'socket' ? 'socket' : answer.ok ? 'polling' : 'offline';
        if (!answer.ok) return update({ link });
        const { boss } = answer.value;
        if (boss === null) return update({ link, over: true });
        const { awake, echoes, ...shown } = boss;
        const quiet = awake < QUIET_BELOW;
        update({
            link,
            awake,
            quiet,
            echoes: quiet ? echoes : null,
            ...(asked > warnedAt && { unconfirmed: false }),
            ...(newer(shown) && { boss: shown }),
        });
    };

    let replayedTo = secondOfHour(offset, clock.now());
    const replay = () => {
        const now = secondOfHour(offset, clock.now());
        // A second that went backwards is the next hour, and the night before's hour is over too...
        const due = view.echoes === null || now < replayedTo ? 0 : echoesBetween(view.echoes, replayedTo, now);
        replayedTo = now;
        if (due > 0) update({ echoed: view.echoed + due });
    };

    const close = openSocket(
        offset,
        { onBoss: heard, onLive: () => update({ link: 'socket' }), onDown: () => update({ link: 'polling' }) },
        clock,
    );
    const batcher = createBatcher(clock, (count) => {
        const batch = ++sent;
        void api.hits(page, offset, count).then((answer) => {
            if (answer.ok) heard(answer.value);
            else if (answer.status === 404) return update({ over: true });
            // An older batch answering after a newer one says nothing about how the newer one went.
            if (batch < lastBatchAnswered) return;
            lastBatchAnswered = batch;
            if (answer.ok) update({ refused: null, unconfirmed: false });
            else if (answer.status === 429) update({ refused: answer.message ?? null });
            else {
                warnedAt = sent;
                update({ unconfirmed: true });
            }
        });
    });
    void ask();
    every(POLL_MS, () => void ask());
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
