import { createApi } from './api.ts';
import { bandName, bossBandNow, is2am, nextTwoAm, visitorBand, waitName } from './band.ts';
import { type BossFight, enterBossFight } from './boss-fight.ts';
import { pageId, type Presence, startPresence } from './presence.ts';
import { wallClock } from './wall-clock.ts';

/** Where the visitor stands against the clock: their band, whether it is their 2am, and if not, where the boss is. */
export interface Hour {
    readonly band: number;
    readonly up: boolean;
    /** Where the boss is now: the whole-hour band whose 2am it is, by name. */
    readonly bossBand: string;
    /** How long until the visitor's own 2am starts, in words. */
    readonly wait: string;
}

/** The live layer as the page's screens use it. */
export interface LiveClient {
    readonly presence: Presence;
    hour: () => Hour;
    /** Counts a win as an urge resisted, once a page load however often it is called. */
    resist: () => void;
    enterBossFight: () => BossFight;
}

let client: LiveClient | null = null;

/** The page's live layer, started on first use. It beats from then on, for as long as the page is open. */
export function liveClient(): LiveClient {
    client ??= createClient();

    return client;
}

function createClient(): LiveClient {
    const api = createApi();
    const clock = wallClock;
    const band = () => visitorBand(clock.now());
    const id = pageId();
    let resisted = false;

    return {
        presence: startPresence(api, clock, id, visitorBand),
        hour() {
            const now = clock.now();

            return {
                band: band(),
                up: is2am(band(), now),
                bossBand: bandName(bossBandNow(now)),
                wait: waitName(nextTwoAm(now, visitorBand) - now),
            };
        },
        resist() {
            if (resisted) return;
            resisted = true;
            void api.resisted(id);
        },
        enterBossFight: () => enterBossFight(band(), id, api, clock),
    };
}
