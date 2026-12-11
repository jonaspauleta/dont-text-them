import { useEffect, useMemo } from 'react';

import type { Game } from './game.ts';
import { FightScreen } from './FightScreen.tsx';
import type { Setup } from './setup.ts';
import { createGameStore } from './store.ts';
import { GameProvider } from './use-game.ts';

export interface FightGameProps {
    setup: Setup;
    /** The flags the monster is made of, in the order they were picked. */
    picks: readonly string[];
    /** The monster was just put together by picking: its last part snaps in as the reveal opens. */
    snap: boolean;
    onReplay: () => void;
}

/**
 * Everything after the picker, and the chunk that holds the battle rules. The picker loads without it and fetches it once
 * the page is up. The game starts when this appears, so no timer runs while the chunk is still on its way.
 */
export default function FightGame({ setup, picks, snap, onReplay }: FightGameProps) {
    const { clock, bridge } = setup;
    const game = useMemo<Game>(() => ({ clock, store: createGameStore({ clock, picks }) }), [clock, picks]);

    useEffect(() => {
        game.store.start();
        bridge?.playing(game.store);

        return () => {
            game.store.stop();
            bridge?.playing(null);
        };
    }, [game, bridge]);

    return (
        <GameProvider value={game}>
            <FightScreen snap={snap} onReplay={onReplay} />
        </GameProvider>
    );
}
