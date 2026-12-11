import { InvalidSeedKey, parseSeedKey } from '../sprite/seed.ts';

export interface Entry {
    /** The flags of the monster the address names, if it names one. */
    readonly picks: readonly string[];
    /** The part of the address after `/m/` when it is not a monster. */
    readonly unknown: string | null;
    /** The address asks for the test hooks. */
    readonly test: boolean;
    /** The address is a friend's link: someone else built the monster. */
    readonly friend: boolean;
}

/**
 * What a page address asks for: `/m/{seedKey}` opens that monster, `?from=friend` says a friend built it (only a monster
 * the address really names can be a friend's), and `?test=1` turns on the test hooks.
 */
export function parseEntry(address: string): Entry {
    const { pathname, searchParams } = new URL(address, 'https://game.invalid');
    const test = searchParams.get('test') === '1';
    const friend = searchParams.get('from') === 'friend';
    const named = /^\/m\/([^/]+)\/?$/.exec(pathname)?.[1];
    if (named === undefined) return { picks: [], unknown: null, test, friend: false };

    try {
        return { picks: parseSeedKey(decodeURIComponent(named)).map((flag) => flag.id), unknown: null, test, friend };
    } catch (error) {
        if (error instanceof InvalidSeedKey || error instanceof URIError) {
            return { picks: [], unknown: named, test, friend: false };
        }
        throw error;
    }
}

/** The link that opens `seedKey` on the site at `siteUrl` (the application URL, with or without a closing slash). */
export function monsterLink(siteUrl: string, seedKey: string): string {
    return `${siteUrl.replace(/\/+$/, '')}/m/${seedKey}`;
}

/** The same link, marked as one a friend built. */
export const friendLink = (siteUrl: string, seedKey: string): string => `${monsterLink(siteUrl, seedKey)}?from=friend`;

/**
 * Moves the address bar to the monster, or back to the picker, without a page load and without a new history entry.
 * The query and the fragment stay, so `?test=1` survives a reload and `#debug` survives the pick of the last flag. A
 * friend's mark does not: a monster the visitor picked for themselves is not one a friend built.
 */
export function showAddress(seedKey: string | null): void {
    const path = seedKey === null ? '/' : `/m/${seedKey}`;
    const query = new URLSearchParams(window.location.search);
    query.delete('from');
    const search = query.size === 0 ? '' : `?${query}`;
    window.history.replaceState(window.history.state, '', `${path}${search}${window.location.hash}`);
}
