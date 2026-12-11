import { FLAGS_TO_PICK } from '../game/picking.ts';
import {
    type Action,
    COOKIE_TAPS,
    initialSession,
    type Phase,
    type SessionEvent,
    type SessionState,
    step,
} from '../game/session.ts';
import type { Clock } from './clock.ts';
import { attackLine, defeatLine, NO_COOKIES_LINE, rejectLine, shedLine } from './lines.ts';
import {
    DEFEAT_BEAT_MS,
    ENEMY_PAUSE_MS,
    FAKE_SEND_MS,
    LOSE_REVEAL_MS,
    QUOTE_MS,
    REVEAL_CARD_MS,
    REVEAL_HOLD_MS,
    TICK_MS,
} from './timing.ts';

/** What the screen shows: the reducer's state, plus what only a screen needs to remember. */
export interface GameView {
    readonly session: SessionState;
    /** The last lines said, which is all the log shows, kept across fights. */
    readonly log: readonly string[];
    /** How many times the visitor touched the screen during the countdown. */
    readonly resets: number;
    /** The reveal's hold is over: the name card and the Start button may show. */
    readonly revealed: boolean;
    /** Counts every action that changed the state, so a screen can tell a new action from the same state again. */
    readonly version: number;
    readonly lastAction: Action['type'] | null;
    /** The game's time when the ex fight began, or null before it. */
    readonly startedAt: number | null;
    /** How long the fights took, from the first move to the last one: set once, when the countdown or the draft begins. */
    readonly playedMs: number | null;
}

export interface GameStore {
    view: () => GameView;
    subscribe: (listener: () => void) => () => void;
    dispatch: (action: Action) => void;
    /** Starts the timers the current screen needs. Call once when it appears, and `stop` when it goes. */
    start: () => void;
    stop: () => void;
    /** The name card waits while `held` (the visitor is typing a name), and gives the full time again when it is let go. */
    holdReveal: (held: boolean) => void;
}

export interface StoreOptions {
    readonly clock: Clock;
    /** The flags the monster is made of, picked before the game starts. */
    readonly picks: readonly string[];
}

/** The log shows two lines: the one before, quieter, and the newest. */
const LOG_LINES = 2;

/** The phases that end the fights: the countdown after a win, the draft after a loss. */
const FIGHTS_OVER: readonly Phase[] = ['countdown', 'lose-draft'];

const fresh: GameView = {
    session: initialSession,
    log: [],
    resets: 0,
    revealed: false,
    version: 0,
    lastAction: null,
    startedAt: null,
    playedMs: null,
};

export function createGameStore({ clock, picks }: StoreOptions): GameStore {
    let view = picks.reduce<GameView>(
        (current, flagId) => apply(current, { type: 'pick', flagId }, clock.now()),
        fresh,
    );
    const listeners = new Set<() => void>();
    const timers = new Set<number>();
    let screen = '';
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

    const showCard = () => {
        view = { ...view, revealed: true };
        listeners.forEach((listener) => listener());
    };

    const sayNoCookies = () => {
        view = { ...view, log: said(view.log, [NO_COOKIES_LINE]) };
        listeners.forEach((listener) => listener());
    };

    const startScreen = (session: SessionState) => {
        const next = (ms: number) => later(ms, () => dispatch({ type: 'continue' }));
        const enemyTurn = (ms: number) => later(ms, () => dispatch({ type: 'enemy-turn' }));
        switch (session.phase) {
            case 'reveal':
                later(REVEAL_HOLD_MS, showCard);

                return next(REVEAL_HOLD_MS + REVEAL_CARD_MS);
            case 'ex-fight':
            case 'self-round':
                if (session.waitingFor !== 'enemy') return;
                // The ex waits out the banner's last words: the log shows two lines, and the ex's answer would push the first out.
                if (view.lastAction === 'cookie-tap') {
                    later(DEFEAT_BEAT_MS, sayNoCookies);

                    return enemyTurn(2 * DEFEAT_BEAT_MS);
                }

                return enemyTurn(ENEMY_PAUSE_MS);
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

    /** A touch starts the five seconds over, so the ticks start over with it: none may count time from before the touch. */
    const restartCountdown = () => {
        timers.forEach((handle) => clock.clearTimeout(handle));
        timers.clear();
        tickLoop(clock.now());
    };

    /** Brings the timers in line with the screen: new ones when the screen changed. */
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
    };

    const dispatch = (action: Action) => {
        const next = apply(view, action, clock.now());
        if (next === view) return;
        view = next;
        sync();
        if (action.type === 'input' && running && view.session.phase === 'countdown') restartCountdown();
        listeners.forEach((listener) => listener());
    };

    return {
        view: () => view,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        dispatch,
        start() {
            running = true;
            screen = '';
            sync();
        },
        stop() {
            running = false;
            timers.forEach((handle) => clock.clearTimeout(handle));
            timers.clear();
        },
        holdReveal(held) {
            if (!running || view.session.phase !== 'reveal' || !view.revealed) return;
            timers.forEach((handle) => clock.clearTimeout(handle));
            timers.clear();
            if (!held) later(REVEAL_CARD_MS, () => dispatch({ type: 'continue' }));
        },
    };
}

/** The next view after `action` at game time `now`, or `view` itself when the reducer ignored it. */
function apply(view: GameView, action: Action, now: number): GameView {
    const session = step(view.session, action);
    if (session === view.session) return view;

    const startedAt = view.startedAt ?? (session.phase === 'ex-fight' ? now : null);
    const over = view.playedMs === null && startedAt !== null && FIGHTS_OVER.includes(session.phase);

    return {
        session,
        log: said(view.log, newLines(session, session.events)),
        resets: action.type === 'input' && view.session.phase === 'countdown' ? view.resets + 1 : view.resets,
        revealed: view.revealed,
        version: view.version + 1,
        lastAction: action.type,
        startedAt,
        playedMs: over ? now - startedAt : view.playedMs,
    };
}

const said = (log: readonly string[], lines: readonly string[]) => [...log, ...lines].slice(-LOG_LINES);

function newLines(session: SessionState, events: readonly SessionEvent[]): string[] {
    const seedKey = session.seedKey!;

    return events.flatMap((event) => {
        switch (event.kind) {
            case 'log':
                return [event.line];
            case 'shed':
                return [shedLine(seedKey, FLAGS_TO_PICK - session.flagsRemaining.length)];
            // The seventh tap catches the banner instead of provoking it.
            case 'reject': {
                const { taps } = session.cookieBoss;

                return taps < COOKIE_TAPS ? [rejectLine(seedKey, taps), attackLine(seedKey, taps)] : [];
            }
            case 'banner-defeated':
                return [defeatLine(seedKey)];
            default:
                return [];
        }
    });
}
