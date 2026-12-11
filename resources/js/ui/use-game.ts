import { createContext, useContext, useSyncExternalStore } from 'react';

import type { Game } from './game.ts';
import type { GameView } from './store.ts';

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
