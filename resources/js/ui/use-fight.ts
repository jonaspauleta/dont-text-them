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

/** Fetches the fight's chunk and the effects' once. */
function loadFight(): Promise<Loaded> {
    loading ??= Promise.all([import('./FightGame.tsx'), import('../chaos/Chaos.tsx'), import('./FriendLink.tsx')]).then(
        ([fight, chaos, friend]) =>
            (loaded = { Fight: fight.default, Chaos: chaos.Chaos, FriendLink: friend.FriendLink }),
    );

    return loading;
}

/** Runs `then` at the start of the next frame, which the browser begins only once it has painted the one now being drawn. */
function afterPaint(then: () => void): () => void {
    let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(then);
    });

    return () => cancelAnimationFrame(frame);
}

/**
 * The fight's screens and the effects, fetched as soon as the picker has painted, so they stay out of the first load. The picker waits for them (`fight` is null
 * until they are here), so once a visitor can pick, nothing is left to download and the game plays with the network
 * gone. `failed` says the fetch did not work. `retry` reloads this address: a failed chunk or stylesheet can stay failed for
 * the document that asked for it, and a deploy may have replaced the chunks the page was built to ask for.
 */
export function useFight(): { fight: Loaded | null; failed: boolean; retry: () => void } {
    const [fight, setFight] = useState<Loaded | null>(loaded);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (fight !== null) return;
        let current = true;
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
    }, [fight]);

    return { fight, failed, retry: () => window.location.reload() };
}
