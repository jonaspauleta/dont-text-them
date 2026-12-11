import { useEffect, useState, useSyncExternalStore } from 'react';

import type { LiveClient } from '../live/client.ts';
import type { Awake } from '../live/presence.ts';

let loaded: LiveClient | null = null;
let loading: Promise<LiveClient | null> | null = null;

/**
 * Fetches the live layer's chunk once and starts it, so the page beats from then on. A failed fetch is forgotten, so a
 * later screen may try again.
 */
export function loadLive(): Promise<LiveClient | null> {
    loading ??= import('../live/client.ts').then(
        ({ liveClient }) => (loaded = liveClient()),
        () => {
            loading = null;

            return null;
        },
    );

    return loading;
}

/**
 * The live layer, or null while its chunk is on the way or could not come. The page loads it once the fight's code is
 * here (`pages/Game.tsx`), and nothing in the game waits for it: every screen is whole without it.
 */
export function useLive(): LiveClient | null {
    const [live, setLive] = useState(loaded);

    useEffect(() => {
        if (live !== null) return;
        let current = true;
        void loadLive().then((client) => current && setLive(client));

        return () => {
            current = false;
        };
    }, [live]);

    return live;
}

const nobody = () => () => {};
const unknown: Awake = { count: null, quiet: false, offline: false };

/** Who is awake, as the page's last beat heard it. */
export function useAwake(live: LiveClient | null): Awake {
    return useSyncExternalStore(live?.presence.subscribe ?? nobody, live?.presence.view ?? (() => unknown));
}
