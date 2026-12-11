import { InvalidSeedKey, parseSeedKey } from '../sprite/seed.ts';

export interface Entry {
    /** The flags of the monster the address names, if it names one. */
    readonly picks: readonly string[];
    /** The part of the address after `/m/` when it is not a monster. */
    readonly unknown: string | null;
    /** The address asks for the test hooks. */
    readonly test: boolean;
}

/** What a page address asks for: `/m/{seedKey}` opens that monster, and `?test=1` turns on the test hooks. */
export function parseEntry(address: string): Entry {
    const { pathname, searchParams } = new URL(address, 'https://game.invalid');
    const test = searchParams.get('test') === '1';
    const named = /^\/m\/([^/]+)\/?$/.exec(pathname)?.[1];
    if (named === undefined) return { picks: [], unknown: null, test };

    try {
        return { picks: parseSeedKey(decodeURIComponent(named)).map((flag) => flag.id), unknown: null, test };
    } catch (error) {
        if (error instanceof InvalidSeedKey || error instanceof URIError) return { picks: [], unknown: named, test };
        throw error;
    }
}

/**
 * Moves the address bar to the monster, or back to the picker, without a page load and without a new history entry.
 * The query and the fragment stay, so `?test=1` survives a reload and `#debug` survives the pick of the last flag.
 */
export function showAddress(seedKey: string | null): void {
    const path = seedKey === null ? '/' : `/m/${seedKey}`;
    window.history.replaceState(window.history.state, '', `${path}${window.location.search}${window.location.hash}`);
}
