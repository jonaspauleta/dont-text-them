import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Game } from './game.ts';
import { FightScreen } from './FightScreen.tsx';
import { Greeting } from './Greeting.tsx';
import type { Setup } from './setup.ts';
import { createGameStore } from './store.ts';
import { GameProvider } from './use-game.ts';

export interface FightGameProps {
    setup: Setup;
    /** The site's public address (`APP_URL`). */
    siteUrl: string;
    /** The flags the monster is made of, in the order they were picked. */
    picks: readonly string[];
    /** A friend built this monster: the game says so before the reveal. */
    fromFriend: boolean;
    /** Nothing has been played yet in this page load. */
    firstPlay: boolean;
    /** The coins the visitor's taps on the flags earned, which the fight's tally starts from. */
    coins: number;
    onReplay: () => void;
    onBuildFriend: () => void;
}

/**
 * Everything after the picker, and the chunk that holds the battle rules. The picker loads without it and fetches it once
 * the page is up. The game starts when this appears, so no timer runs while the chunk is still on its way.
 */
export default function FightGame({ fromFriend, ...props }: FightGameProps) {
    const [greeted, setGreeted] = useState(!fromFriend);
    const greet = useCallback(() => setGreeted(true), []);

    return greeted ? <Playing {...props} /> : <Greeting clock={props.setup.clock} onDone={greet} />;
}

function Playing({
    setup,
    siteUrl,
    picks,
    firstPlay,
    coins,
    onReplay,
    onBuildFriend,
}: Omit<FightGameProps, 'fromFriend'>) {
    const { clock, bridge } = setup;
    const game = useMemo<Game>(
        () => ({ clock, setup, siteUrl, firstPlay, coins, store: createGameStore({ clock, picks }) }),
        [clock, setup, siteUrl, firstPlay, coins, picks],
    );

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
            <FightScreen onReplay={onReplay} onBuildFriend={onBuildFriend} />
        </GameProvider>
    );
}
