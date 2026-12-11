import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';

import { type Entry } from './address.ts';
import { realClock } from './clock.ts';
import type { Game } from './game.ts';
import { createGameStore, type GameView } from './store.ts';

const GameContext = createContext<Game | null>(null);
export const GameProvider = GameContext.Provider;

export function useGameContext(): Game {
    return useContext(GameContext)!;
}

/** The game's current view, and a re-render whenever it changes. */
export function useView(): GameView {
    const { store } = useGameContext();

    return useSyncExternalStore(store.subscribe, store.view);
}

/**
 * The game for this page, or null for the moment before the test hooks load. Only an address with `?test=1` loads them,
 * and they come from their own chunk, so nobody else downloads them.
 */
export function useGame(entry: Entry): Game | null {
    const [game, setGame] = useState<Game | null>(() =>
        entry.test
            ? null
            : {
                  clock: realClock,
                  store: createGameStore({ clock: realClock, random: Math.random, picks: entry.picks }),
              },
    );

    useEffect(() => {
        if (!entry.test) return;
        let current = true;
        void import('./test-hooks.ts').then(({ openTestGame }) => current && setGame(openTestGame(entry.picks)));

        return () => {
            current = false;
        };
    }, [entry]);

    useEffect(() => {
        game?.store.start();

        return () => game?.store.stop();
    }, [game]);

    return game;
}
