import { useCallback, useEffect, useMemo, useState } from 'react';

import { copy } from '../game/data.ts';
import { generateSprite } from '../sprite/generate.ts';
import { monsterName } from '../sprite/name.ts';
import { BossFight } from './BossFight.tsx';
import { BossOffer } from './BossOffer.tsx';
import { Footer, Helpline } from './Footer.tsx';
import { lineFor, winVerdict } from './lines.ts';
import { MonsterStage } from './MonsterStage.tsx';
import { cardSeconds, playedTime } from './played.ts';
import { PixelText } from './PixelText.tsx';
import { Column } from './Shell.tsx';
import { useGameContext } from './use-game.ts';
import { useLive } from './use-live.ts';

interface Props {
    seedKey: string;
    won: boolean;
    /** How long the fights took. */
    playedMs: number;
    onReplay: () => void;
    onBuildFriend: () => void;
}

/**
 * The end: the monster, what the game says about it, how long it took, the card the server draws for this monster, and
 * the ways on: a new game, a monster for a friend, or at 2am the "U UP?" boss. On a loss the helpline has a place of its
 * own, under the verdict, as well as its place in the footer.
 */
export function ResultScreen({ seedKey, won, playedMs, onReplay, onBuildFriend }: Props) {
    const { clock } = useGameContext();
    const live = useLive();
    const [fighting, setFighting] = useState(false);
    const leave = useCallback(() => setFighting(false), []);
    const { name } = monsterName(seedKey);
    const sprite = useMemo(() => generateSprite(seedKey), [seedKey]);
    // The card comes from the server. Offline the ending is complete without it, so it leaves no broken image behind.
    const [cardFailed, setCardFailed] = useState(false);
    const time = playedTime(playedMs);
    // Only a win names the time, so a lost card is the same image for every play of the monster and the server keeps one.
    const card = `/card/${seedKey}/${won ? `win.png?t=${cardSeconds(playedMs)}` : 'lose.png'}`;

    useEffect(() => {
        if (won) live?.resist();
    }, [won, live]);

    if (fighting && live !== null) return <BossFight live={live} seedKey={seedKey} onLeave={leave} />;

    return (
        <Column className="items-center gap-4 p-4 pb-6 text-center">
            <h1 className="m-0 mt-2">
                <PixelText
                    text={won ? 'You did not text them' : 'Nothing was sent'}
                    columns={14}
                    color={won ? '#ffd23f' : '#ff8fa6'}
                    shadow="#8c1d2c"
                    size="0.1875rem"
                />
            </h1>
            <div
                role="img"
                aria-label={`${name}, ${won ? 'defeated' : 'undefeated'}`}
                className="relative h-40 w-full shrink-0 overflow-hidden border-4 border-paper/30"
            >
                <MonsterStage sprite={sprite} clock={clock} ghost={won} />
            </div>
            <p className="m-0 max-w-[24rem] text-sm leading-snug font-bold" role="status">
                {won ? winVerdict(seedKey, name, time) : lineFor(copy.lose.reveal, seedKey, 'lose-reveal')}
            </p>
            <p className="m-0 text-xs text-dust">
                Time played <span className="font-bold text-paper">{time}</span>
            </p>
            {!won && <Helpline />}
            {live !== null && <BossOffer live={live} seedKey={seedKey} onFight={() => setFighting(true)} />}
            {!cardFailed && (
                <img
                    src={card}
                    width={1200}
                    height={630}
                    alt={`The share card: ${name}, ${won ? 'defeated' : 'undefeated'}.`}
                    className="aspect-[1200/630] w-full border-4 border-paper bg-paper/10 text-xs"
                    onError={() => setCardFailed(true)}
                />
            )}
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onReplay}>
                new red flags, same you
            </button>
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onBuildFriend}>
                Build your friend's ex
            </button>
            <Footer />
        </Column>
    );
}
