import { useEffect, useMemo, useRef } from 'react';

import { Chaos } from '../chaos/Chaos.tsx';
import { copy } from '../game/data.ts';
import type { Phase } from '../game/session.ts';
import { generateSprite } from '../sprite/generate.ts';
import { shedSprite } from '../sprite/shed.ts';
import { CookieBanner } from './CookieBanner.tsx';
import { CountdownRing } from './CountdownRing.tsx';
import { EnemyTag } from './EnemyTag.tsx';
import { LiveStrip } from './LiveStrip.tsx';
import { LoseCard } from './LoseCard.tsx';
import { type Cue, MonsterStage, type StageHandle } from './MonsterStage.tsx';
import { MoveChips } from './MoveChips.tsx';
import { NameField } from './NameField.tsx';
import { Panel } from './Panel.tsx';
import { QuoteScreen } from './QuoteScreen.tsx';
import { RevealCard } from './RevealCard.tsx';
import { ResultScreen } from './ResultScreen.tsx';
import { Shell } from './Shell.tsx';
import { TwistLine } from './TwistLine.tsx';
import { useGameContext, useView } from './use-game.ts';
import { useTwist } from './use-twist.ts';

/** Where the stage's card or banner needs room, the monster stands smaller or to one side. */
const STANCE: Partial<Record<Phase, 'small' | 'corner'>> = { reveal: 'small', 'cookie-boss': 'corner' };

interface Props {
    onReplay: () => void;
    onBuildFriend: () => void;
}

/** The screen for the game's current phase. */
export function FightScreen({ onReplay, onBuildFriend }: Props) {
    const { session, playedMs } = useView();

    if (session.phase === 'quote') return <QuoteScreen seedKey={session.seedKey!} />;
    if (session.phase === 'result-win' || session.phase === 'result-lose') {
        return (
            <ResultScreen
                seedKey={session.seedKey!}
                won={session.phase === 'result-win'}
                playedMs={playedMs!}
                onReplay={onReplay}
                onBuildFriend={onBuildFriend}
            />
        );
    }

    return <Arena />;
}

function Arena() {
    const { store, clock, setup } = useGameContext();
    const { session, log, resets, revealed, version, lastAction } = useView();
    const { phase, seedKey, events } = session;
    const stage = useRef<StageHandle>(null);
    const twisting = phase === 'twist';
    const twist = useTwist(twisting);
    // The ex stands on the stage until the twist's first line, then the visitor's own monster takes it.
    const own = phase === 'self-round' || phase === 'countdown' || (twisting && twist.lines > 0);
    const sprite = useMemo(
        () => (own ? shedSprite(seedKey!, session.flagsRemaining) : generateSprite(seedKey!)),
        [own, seedKey, session.flagsRemaining],
    );
    // The opponent's lunge is the stage's own, and so are the ex's fall and the visitor's walk in. A hit on the opponent
    // is the effects' business: see Chaos.
    const cue = useMemo<Cue | null>(() => {
        if (twisting) return { kind: own ? 'walk' : 'fall', id: version };

        return lastAction === 'enemy-turn' ? { kind: 'lunge', id: version } : null;
    }, [version, lastAction, twisting, own]);

    const move = (moveId: string) => store.dispatch({ type: 'move', moveId });
    const waiting = session.waitingFor === 'enemy' || phase === 'cookie-boss';
    // The twist's beat of silence: the effects stop, and come back with the first line.
    const hushed = twisting && twist.beat === 'silent';
    const size = twisting ? (own ? 'small' : 'full') : (STANCE[phase] ?? 'full');

    return (
        <Shell
            stage={
                <MonsterStage
                    ref={stage}
                    sprite={sprite}
                    clock={clock}
                    cue={cue}
                    mirrored={own}
                    size={size}
                    ghost={phase === 'countdown'}
                    dark={phase === 'reveal' && !revealed}
                >
                    {(phase === 'ex-fight' || phase === 'self-round' || phase === 'cookie-boss') && (
                        <LiveStrip seedKey={seedKey!} />
                    )}
                    <Chaos
                        setup={setup}
                        level={hushed ? 0 : session.chaosLevel}
                        version={version}
                        events={events}
                        seedKey={seedKey!}
                        stage={stage}
                    />
                    {phase === 'reveal' && revealed && <RevealCard seedKey={seedKey!} />}
                    {(phase === 'ex-fight' || phase === 'self-round') && <EnemyTag session={session} />}
                    {phase === 'cookie-boss' && (
                        <CookieBanner
                            taps={session.cookieBoss.taps}
                            seedKey={seedKey!}
                            onTap={() => store.dispatch({ type: 'cookie-tap' })}
                        />
                    )}
                    {twisting && <TwistLine line={copy.twist[twist.lines - 1]} />}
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
                        <>
                            <NameField onHold={store.holdReveal} />
                            <Action label="Start" onClick={() => store.dispatch({ type: 'continue' })} />
                        </>
                    )}
                    {(phase === 'ex-fight' || phase === 'self-round' || phase === 'cookie-boss') && (
                        <MoveChips moves={session.moves} waiting={waiting} onMove={move} />
                    )}
                    {twisting && twist.beat === 'done' && (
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
