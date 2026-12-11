import { usePage } from '@inertiajs/react';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { FlagGrid } from '../ui/FlagGrid.tsx';
import { type Cue } from '../ui/MonsterStage.tsx';
import { PickerStage } from '../ui/PickerStage.tsx';
import { Shell } from '../ui/Shell.tsx';
import { parseEntry, showAddress } from '../ui/address.ts';
import { GameProvider, useGame, useGameContext, useView } from '../ui/use-game.ts';

const loadFightScreen = () => import('../ui/FightScreen.tsx');
const FightScreen = lazy(loadFightScreen);

export default function Game() {
    const { url } = usePage();
    const entry = useMemo(() => parseEntry(url), [url]);
    const game = useGame(entry);

    useLayoutEffect(() => {
        document.getElementById('premise')?.remove();
    }, []);

    return game === null ? null : (
        <GameProvider value={game}>
            <Screen unknown={entry.unknown} />
        </GameProvider>
    );
}

function Screen({ unknown }: { unknown: string | null }) {
    const { store, clock } = useGameContext();
    const { session, version, lastAction } = useView();
    const picking = session.phase === 'picking';
    const cue = useMemo<Cue | null>(
        () => (lastAction === 'pick' ? { kind: 'snap', id: version } : null),
        [lastAction, version],
    );

    // The address already says where the visitor came from. It moves only when the monster changes.
    const shown = useRef(session.seedKey);
    useEffect(() => {
        if (shown.current === session.seedKey) return;
        shown.current = session.seedKey;
        showAddress(session.seedKey);
    }, [session.seedKey]);

    // The fight is a chunk of its own. Once the picker has painted, fetch it while the visitor reads the flags.
    useEffect(() => {
        const fetchFight = () => void loadFightScreen();
        if ('requestIdleCallback' in window) {
            const idle = window.requestIdleCallback(fetchFight);

            return () => window.cancelIdleCallback(idle);
        }
        const timer = globalThis.setTimeout(fetchFight, 200);

        return () => globalThis.clearTimeout(timer);
    }, []);

    const stage = (
        <PickerStage
            picked={session.picked}
            clock={clock}
            cue={cue}
            unknown={session.picked.length === 0 ? unknown : null}
        />
    );

    if (!picking) {
        return (
            <Suspense fallback={<Shell stage={stage} panel={null} />}>
                <FightScreen />
            </Suspense>
        );
    }

    return (
        <Shell
            stage={stage}
            panel={
                <FlagGrid
                    picked={session.picked}
                    onPick={(flagId) => store.dispatch({ type: 'pick', flagId })}
                    onActivity={store.nudge}
                />
            }
        />
    );
}
