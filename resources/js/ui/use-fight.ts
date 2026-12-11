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

/** Runs `task` once the page has painted. The timeout keeps a busy page from putting it off: the fight has to be in early. */
function afterPaint(task: () => void): () => void {
    if ('requestIdleCallback' in window) {
        const idle = window.requestIdleCallback(task, { timeout: 200 });

        return () => window.cancelIdleCallback(idle);
    }
    const timer = globalThis.setTimeout(task, 200);

    return () => globalThis.clearTimeout(timer);
}

/**
 * The fight's screens, fetched after first paint. `wanted` says the visitor has picked a monster: if the fetch has not
 * finished by then it is made again, and `failed` says it did not arrive, with `retry` to ask once more.
 */
export function useFight(wanted: boolean): { Fight: FightGame | null; failed: boolean; retry: () => void } {
    const [Fight, setFight] = useState<FightGame | null>(loaded);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let current = true;
        const cancel = afterPaint(
            () =>
                void loadFight().then(
                    (component) => current && setFight(() => component),
                    () => undefined,
                ),
        );

        return () => {
            current = false;
            cancel();
        };
    }, []);

    useEffect(() => {
        if (!wanted || Fight !== null) return;
        let current = true;
        setFailed(false);
        loadFight().then(
            (component) => current && setFight(() => component),
            () => current && setFailed(true),
        );

        return () => {
            current = false;
        };
    }, [wanted, Fight, attempt]);

    return { Fight, failed, retry: () => setAttempt((n) => n + 1) };
}
