import { manualClock } from '../ui/manual-clock.ts';
import type { Answer, Boss, LiveApi, LiveState } from './api.ts';
import type { WallClock } from './wall-clock.ts';

/** A wall clock for tests that starts at `start` (an ISO time) and moves only when `advance` moves it. */
export function testWallClock(start: string): WallClock & { advance: (ms: number) => void } {
    const clock = manualClock();
    const epoch = Date.parse(start);

    return { ...clock, now: () => epoch + clock.now() };
}

/** Lets every promise that has already settled run its callbacks. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

type Call = { readonly endpoint: keyof LiveApi; readonly args: readonly unknown[] };

/** An answer, or one that comes when the test settles the promise. */
type Queued = Answer<unknown> | Promise<Answer<unknown>>;

/**
 * A live API for tests that records each call and answers each endpoint with what the test queued for it, or a
 * failure when nothing is queued. A queued promise holds its answer back until the test settles it.
 */
export function fakeApi() {
    const calls: Call[] = [];
    const queued: { [K in keyof LiveApi]: Queued[] } = { beat: [], state: [], resisted: [], hits: [] };
    const answer =
        <T>(endpoint: keyof LiveApi) =>
        (...args: unknown[]): Promise<Answer<T>> => {
            calls.push({ endpoint, args });

            return Promise.resolve(queued[endpoint].shift() ?? { ok: false }) as Promise<Answer<T>>;
        };
    const api: LiveApi = {
        beat: answer('beat'),
        state: answer('state'),
        resisted: answer('resisted'),
        hits: answer('hits'),
    };

    return {
        api,
        calls,
        callsTo: (endpoint: keyof LiveApi) => calls.filter((call) => call.endpoint === endpoint),
        answer: <K extends keyof LiveApi>(endpoint: K, ...answers: Queued[]) => void queued[endpoint].push(...answers),
    };
}

export const ok = <T>(value: T): Answer<T> => ({ ok: true, value });

export const boss = (health: number, hits = 0, maxHealth = 400, generation = 1): Boss => ({
    offset: 60,
    generation,
    health,
    max_health: maxHealth,
    hits,
});

export const state = (value: Partial<LiveState> = {}): LiveState => ({ awake: 9, resisted: 0, boss: null, ...value });
