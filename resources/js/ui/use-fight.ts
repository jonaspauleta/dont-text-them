import { type ComponentType, useEffect, useState } from 'react';

import type { ChaosProps } from '../chaos/Chaos.tsx';
import type { FightGameProps } from './FightGame.tsx';
import type { FriendLink } from './FriendLink.tsx';

/** What the picker waits for: the fight's screens, the effects that answer every tap, and the friend's link. */
interface Loaded {
    readonly Fight: ComponentType<FightGameProps>;
    readonly Chaos: ComponentType<ChaosProps>;
    readonly FriendLink: typeof FriendLink;
}

let loaded: Loaded | null = null;
let loading: Promise<Loaded> | null = null;

/** Fetches the fight's chunk and the effects' once. A failed fetch is forgotten, so the next ask tries again. */
function loadFight(): Promise<Loaded> {
    loading ??= Promise.all([import('./FightGame.tsx'), import('../chaos/Chaos.tsx'), import('./FriendLink.tsx')]).then(
        ([fight, chaos, friend]) =>
            (loaded = { Fight: fight.default, Chaos: chaos.Chaos, FriendLink: friend.FriendLink }),
        (error: unknown) => {
            loading = null;
            throw error;
        },
    );

    return loading;
}

/** Runs `then` once the browser has painted the frame now being drawn. */
function afterPaint(then: () => void): () => void {
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => {
        timer = window.setTimeout(then);
    });

    return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
    };
}

/**
 * The fight's screens and the effects, fetched as soon as the picker has painted, so they stay out of the first load. The picker waits for them (`fight` is null
 * until they are here), so once a visitor can pick, nothing is left to download and the game plays with the network
 * gone. `failed` says the fetch did not work, with `retry` to ask once more.
 */
export function useFight(): { fight: Loaded | null; failed: boolean; retry: () => void } {
    const [fight, setFight] = useState<Loaded | null>(loaded);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (fight !== null) return;
        let current = true;
        setFailed(false);
        const cancel = afterPaint(() =>
            loadFight().then(
                (components) => current && setFight(components),
                () => current && setFailed(true),
            ),
        );

        return () => {
            current = false;
            cancel();
        };
    }, [fight, attempt]);

    return { fight, failed, retry: () => setAttempt((n) => n + 1) };
}
