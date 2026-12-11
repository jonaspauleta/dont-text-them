import {
    type Action,
    FLAGS_TO_PICK,
    initialSession,
    type SessionEvent,
    type SessionState,
    step,
} from '../game/session.ts';
import type { Clock } from './clock.ts';
import { shedLine } from './lines.ts';
import {
    ENEMY_PAUSE_MS,
    FAKE_SEND_MS,
    IDLE_PICK_MS,
    LOSE_REVEAL_MS,
    QUOTE_MS,
    REVEAL_CARD_MS,
    REVEAL_HOLD_MS,
    TICK_MS,
} from './timing.ts';

/** What the screen shows: the reducer's state, plus what only a screen needs to remember. */
export interface GameView {
    readonly session: SessionState;
    /** Every log line so far in order, because each new fight starts a fresh log of its own. */
    readonly log: readonly string[];
    /** How many times the visitor touched the screen during the countdown. */
    readonly resets: number;
    /** Counts every change, so a screen can tell a new action from the same state again. */
    readonly version: number;
    readonly lastAction: Action['type'] | null;
}

export interface GameStore {
    view: () => GameView;
    subscribe: (listener: () => void) => () => void;
    dispatch: (action: Action) => void;
    /** The visitor did something that is not a game action, such as scrolling the flags. */
    nudge: () => void;
    /** Back to the picker with nothing carried over. */
    replay: () => void;
    /** Starts the timers the current screen needs. Call once when it appears, and `stop` when it goes. */
    start: () => void;
    stop: () => void;
}

export interface StoreOptions {
    readonly clock: Clock;
    /** From 0 up to, not including, 1. */
    readonly random: () => number;
    /** Flags picked before the first screen, as when the address names a monster. */
    readonly picks?: readonly string[];
}

const fresh: GameView = { session: initialSession, log: [], resets: 0, version: 0, lastAction: null };

export function createGameStore({ clock, random, picks = [] }: StoreOptions): GameStore {
    let view = picks.reduce<GameView>((current, flagId) => apply(current, { type: 'pick', flagId }), fresh);
    const listeners = new Set<() => void>();
    const timers = new Set<number>();
    let screen = '';
    let idle: number | null = null;
    let running = false;

    const later = (ms: number, callback: () => void) => {
        const handle = clock.setTimeout(() => {
            timers.delete(handle);
            callback();
        }, ms);
        timers.add(handle);
    };

    /** The countdown ticks by the time that really passed, so a late timer never lengthens it. */
    const tickLoop = (last: number) => {
        later(TICK_MS, () => {
            const now = clock.now();
            dispatch({ type: 'tick', ms: now - last });
            if (view.session.phase === 'countdown') tickLoop(now);
        });
    };

    const startScreen = (session: SessionState) => {
        const next = (ms: number) => later(ms, () => dispatch({ type: 'continue' }));
        switch (session.phase) {
            case 'reveal':
                return next(REVEAL_HOLD_MS + REVEAL_CARD_MS);
            case 'ex-fight':
            case 'self-round':
                return session.waitingFor === 'enemy'
                    ? later(ENEMY_PAUSE_MS, () => dispatch({ type: 'enemy-turn' }))
                    : undefined;
            case 'countdown':
                return tickLoop(clock.now());
            case 'quote':
                return next(QUOTE_MS);
            case 'lose-draft':
                return next(FAKE_SEND_MS);
            case 'lose-reveal':
                return next(LOSE_REVEAL_MS);
        }
    };

    const restartIdle = () => {
        if (idle !== null) clock.clearTimeout(idle);
        idle = null;
        if (view.session.phase !== 'picking') return;
        idle = clock.setTimeout(() => {
            idle = null;
            dispatch({ type: 'idle-timeout', seed: Math.floor(random() * 2 ** 32) });
        }, IDLE_PICK_MS);
    };

    /** Brings the timers in line with the screen: new ones when the screen changed, a fresh idle wait while picking. */
    const sync = () => {
        if (!running) return;
        const { phase, waitingFor, round } = view.session;
        const now = `${phase}|${waitingFor}|${round}`;
        if (now !== screen) {
            screen = now;
            timers.forEach((handle) => clock.clearTimeout(handle));
            timers.clear();
            startScreen(view.session);
        }
        restartIdle();
    };

    const dispatch = (action: Action) => {
        const next = apply(view, action);
        if (next === view) return;
        view = next;
        sync();
        listeners.forEach((listener) => listener());
    };

    return {
        view: () => view,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        dispatch,
        nudge: restartIdle,
        replay() {
            view = { ...fresh, version: view.version + 1, lastAction: null };
            sync();
            listeners.forEach((listener) => listener());
        },
        start() {
            running = true;
            screen = '';
            sync();
        },
        stop() {
            running = false;
            timers.forEach((handle) => clock.clearTimeout(handle));
            timers.clear();
            if (idle !== null) clock.clearTimeout(idle);
            idle = null;
        },
    };
}

/** The next view after `action`, or `view` itself when the reducer ignored it. */
function apply(view: GameView, action: Action): GameView {
    const session = step(view.session, action);
    if (session === view.session) return view;

    return {
        session,
        log: [...view.log, ...newLines(session, session.events)],
        resets: action.type === 'input' && view.session.phase === 'countdown' ? view.resets + 1 : view.resets,
        version: view.version + 1,
        lastAction: action.type,
    };
}

function newLines(session: SessionState, events: readonly SessionEvent[]): string[] {
    return events.flatMap((event) => {
        if (event.kind === 'log') return [event.line];
        if (event.kind === 'shed') return [shedLine(session.seedKey!, FLAGS_TO_PICK - session.flagsRemaining.length)];

        return [];
    });
}
