import { type ComponentType, useEffect, useState } from 'react';

import type { FightGameProps } from './FightGame.tsx';

type FightGame = ComponentType<FightGameProps>;

let loaded: FightGame | null = null;
let loading: Promise<FightGame> | null = null;

/** Fetches the fight's chunk once. A failed fetch is forgotten, so the next ask tries again. */
function loadFight(): Promise<FightGame> {
    loading ??= import('./FightGame.tsx').then(
        (module) => (loaded = module.default),
        (error: unknown) => {
            loading = null;
            throw error;
        },
    );

    return loading;
}

/**
 * The fight's screens, fetched as soon as the picker is up. The picker waits for them (`Fight` is null until they are
 * here), so once a visitor can pick, nothing is left to download and the game plays with the network gone. `failed`
 * says the fetch did not work, with `retry` to ask once more.
 */
export function useFight(): { Fight: FightGame | null; failed: boolean; retry: () => void } {
    const [Fight, setFight] = useState<FightGame | null>(loaded);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (Fight !== null) return;
        let current = true;
        setFailed(false);
        loadFight().then(
            (component) => current && setFight(() => component),
            () => current && setFailed(true),
        );

        return () => {
            current = false;
        };
    }, [Fight, attempt]);

    return { Fight, failed, retry: () => setAttempt((n) => n + 1) };
}
