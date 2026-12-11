import type { Clock } from './clock.ts';
import type { GameStore } from './store.ts';

/** One game in the page: its state and the clock its screens read time from. */
export interface Game {
    readonly store: GameStore;
    readonly clock: Clock;
}
