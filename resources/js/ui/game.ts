import type { Clock } from './clock.ts';
import type { Setup } from './setup.ts';
import type { GameStore } from './store.ts';

/** One game in the page: its state, the clock its screens read time from, and what the page shares with it. */
export interface Game {
    readonly store: GameStore;
    readonly clock: Clock;
    readonly setup: Setup;
    /** The site's public address (`APP_URL`), which the links the game hands out are built on. */
    readonly siteUrl: string;
    /** Nothing has been played yet in this page load, so the closing quote is the owner's. */
    readonly firstPlay: boolean;
    /** The coins the visitor's taps on the flags earned, which the fight's tally starts from. */
    readonly coins: number;
}
