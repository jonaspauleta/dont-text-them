/**
 * The live layer's four endpoints (`src/routes/api.rs`). Nothing here throws: a failed call, or one whose body is not
 * what the endpoint sends, is an answer like any other.
 */
import { type Reader, readAwake, readBoss, readResisted, readState } from './answers.ts';

/** The boss as every browser in its band sees it. */
export interface Boss {
    readonly offset: number;
    /** When the server first saw this boss: a later one replaces it, whatever its hits. */
    readonly generation: number;
    readonly health: number;
    readonly max_health: number;
    readonly hits: number;
}

/** One night's hits by when they landed: the second of the hour each slot starts at, and the hits in it. */
export interface Echoes {
    readonly total: number;
    readonly hits: readonly (readonly [second: number, count: number])[];
}

export interface BandBoss extends Boss {
    /** How many are awake in the band. */
    readonly awake: number;
    /** The night before's hits, when the band is quiet and there were any. */
    readonly echoes: Echoes | null;
}

export interface LiveState {
    readonly awake: number;
    readonly resisted: number;
    /** The visitor's boss, while it is up. */
    readonly boss: BandBoss | null;
}

export type Answer<T> =
    | { readonly ok: true; readonly value: T }
    /** `status` is missing when nothing answered at all. `message` is the server's line for a refusal. */
    | { readonly ok: false; readonly status?: number; readonly message?: string };

export interface LiveApi {
    beat: (id: string, offset: number) => Promise<Answer<{ awake: number }>>;
    state: (offset: number) => Promise<Answer<LiveState>>;
    /** Counts a win once a day for the page with `id`, the id its beats carry. */
    resisted: (id: string) => Promise<Answer<{ resisted: number }>>;
    /** Lands a batch of taps from the page with `id` on the boss of the band at `offset`. */
    hits: (id: string, offset: number, count: number) => Promise<Answer<Boss>>;
}

/** A request that has not answered in this long has failed. */
const TIMEOUT_MS = 5000;

export function createApi(fetcher: typeof fetch = (input, init) => fetch(input, init)): LiveApi {
    const call = async <T>(read: Reader<T>, path: string, body?: object): Promise<Answer<T>> => {
        // Not `AbortSignal.timeout`, which an older in-app browser lacks, and which would take every endpoint down with it.
        const timeout = new AbortController();
        const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
        try {
            const response = await fetcher(`/api/live/${path}`, {
                method: body === undefined ? 'GET' : 'POST',
                headers: { accept: 'application/json', 'content-type': 'application/json' },
                body: body === undefined ? undefined : JSON.stringify(body),
                signal: timeout.signal,
            });
            const json: unknown = await response.json().catch(() => null);
            if (response.ok) {
                const value = read(json);

                return value === null ? { ok: false, status: response.status } : { ok: true, value };
            }
            const message = (json as { message?: unknown } | null)?.message;

            return { ok: false, status: response.status, message: typeof message === 'string' ? message : undefined };
        } catch {
            return { ok: false };
        } finally {
            clearTimeout(timer);
        }
    };

    return {
        beat: (id, offset) => call(readAwake, 'beat', { id, offset }),
        state: (offset) => call(readState, `state?offset=${offset}`),
        resisted: (id) => call(readResisted, 'resisted', { id }),
        hits: (id, offset, count) => call(readBoss, `uup/${offset}/hits`, { id, count }),
    };
}
