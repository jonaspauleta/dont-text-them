import { useEffect, useMemo } from 'react';

import type { Phase } from '../game/session.ts';
import { generateSprite } from '../sprite/generate.ts';
import { shedSprite } from '../sprite/shed.ts';
import { CookieBanner } from './CookieBanner.tsx';
import { CountdownRing } from './CountdownRing.tsx';
import { EnemyTag } from './EnemyTag.tsx';
import { LoseCard } from './LoseCard.tsx';
import { type Cue, MonsterStage } from './MonsterStage.tsx';
import { MoveChips } from './MoveChips.tsx';
import { Panel } from './Panel.tsx';
import { QuoteScreen } from './QuoteScreen.tsx';
import { RevealCard } from './RevealCard.tsx';
import { ResultScreen } from './ResultScreen.tsx';
import { Shell } from './Shell.tsx';
import { TwistLines } from './TwistLines.tsx';
import { useGameContext, useView } from './use-game.ts';

/** Where the stage's card or banner needs room, the monster stands smaller or to one side. */
const STANCE: Partial<Record<Phase, 'small' | 'corner'>> = { reveal: 'small', twist: 'small', 'cookie-boss': 'corner' };

/** The phases where the visitor's own monster is on the stage, not the ex. */
const OWN_MONSTER: readonly Phase[] = ['twist', 'self-round', 'countdown'];

interface Props {
    snap: boolean;
    onReplay: () => void;
}

/** The screen for the game's current phase. */
export function FightScreen({ snap, onReplay }: Props) {
    const { session } = useView();

    if (session.phase === 'quote') return <QuoteScreen seedKey={session.seedKey!} />;
    if (session.phase === 'result-win' || session.phase === 'result-lose') {
        return <ResultScreen seedKey={session.seedKey!} won={session.phase === 'result-win'} onReplay={onReplay} />;
    }

    return <Arena snap={snap} />;
}

function Arena({ snap }: { snap: boolean }) {
    const { store, clock } = useGameContext();
    const { session, log, resets, revealed, version, lastAction } = useView();
    const { phase, seedKey, events } = session;
    const own = OWN_MONSTER.includes(phase);
    const sprite = useMemo(
        () => (own ? shedSprite(seedKey!, session.flagsRemaining) : generateSprite(seedKey!)),
        [own, seedKey, session.flagsRemaining],
    );
    const cue = useMemo<Cue | null>(() => {
        if (snap && lastAction === 'pick') return { kind: 'snap', id: version };
        if (lastAction === 'enemy-turn') return { kind: 'lunge', id: version };
        const hurt = events.some((event) => event.kind === 'damage' && event.amount > 0);

        return lastAction === 'move' && hurt ? { kind: 'hit', id: version } : null;
    }, [snap, version, lastAction, events]);

    const move = (moveId: string) => store.dispatch({ type: 'move', moveId });
    const waiting = session.waitingFor === 'enemy' || phase === 'cookie-boss';

    return (
        <Shell
            stage={
                <MonsterStage
                    sprite={sprite}
                    clock={clock}
                    cue={cue}
                    mirrored={own}
                    size={STANCE[phase] ?? 'full'}
                    ghost={phase === 'countdown'}
                >
                    {phase === 'reveal' && revealed && <RevealCard seedKey={seedKey!} />}
                    {(phase === 'ex-fight' || phase === 'self-round') && <EnemyTag session={session} />}
                    {phase === 'cookie-boss' && (
                        <CookieBanner
                            taps={session.cookieBoss.taps}
                            seedKey={seedKey!}
                            onTap={() => store.dispatch({ type: 'cookie-tap' })}
                        />
                    )}
                    {phase === 'twist' && <TwistLines />}
                    {phase === 'countdown' && (
                        <CountdownRing countdownMs={session.countdownMs} resets={resets} seedKey={seedKey!} />
                    )}
                    {(phase === 'lose-draft' || phase === 'lose-reveal') && (
                        <LoseCard seedKey={seedKey!} revealed={phase === 'lose-reveal'} />
                    )}
                </MonsterStage>
            }
            panel={
                <Panel session={session} log={log}>
                    {phase === 'reveal' && revealed && (
                        <Action label="Start" onClick={() => store.dispatch({ type: 'continue' })} />
                    )}
                    {(phase === 'ex-fight' || phase === 'self-round' || phase === 'cookie-boss') && (
                        <MoveChips moves={session.moves} waiting={waiting} onMove={move} />
                    )}
                    {phase === 'twist' && (
                        <Action label="Face it" onClick={() => store.dispatch({ type: 'continue' })} />
                    )}
                    {phase === 'lose-reveal' && (
                        <Action label="Ok" onClick={() => store.dispatch({ type: 'continue' })} />
                    )}
                    {phase === 'countdown' && <PutThePhoneDown />}
                </Panel>
            }
        />
    );
}

function Action({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button type="button" className="chip w-full items-center text-center text-base" onClick={onClick}>
            {label}
        </button>
    );
}

/** The last button. Any touch of the screen, this button's included, starts the five seconds again. */
function PutThePhoneDown() {
    const { store } = useGameContext();

    useEffect(() => {
        const touched = () => store.dispatch({ type: 'input' });
        window.addEventListener('pointerdown', touched);
        window.addEventListener('keydown', touched);

        return () => {
            window.removeEventListener('pointerdown', touched);
            window.removeEventListener('keydown', touched);
        };
    }, [store]);

    return (
        <button type="button" className="chip min-h-20 w-full items-center text-center text-xl">
            Put the phone down
        </button>
    );
}
