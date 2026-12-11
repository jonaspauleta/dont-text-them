import { useState } from 'react';

import { copy } from '../game/data.ts';
import { monsterName } from '../sprite/name.ts';
import { lineFor } from './lines.ts';
import { PixelText } from './PixelText.tsx';
import { Column } from './Shell.tsx';

interface Props {
    seedKey: string;
    won: boolean;
    onReplay: () => void;
}

// The win lines that do not name a fight length: the page does not time the fight.
const untimedWins = copy.share.win.filter((line) => !line.includes('{time}'));

/** The end: what the game says about it, the card the server draws for this monster, and the way back to the picker. */
export function ResultScreen({ seedKey, won, onReplay }: Props) {
    const { name } = monsterName(seedKey);
    // The card comes from the server. Offline the ending is complete without it, so it leaves no broken image behind.
    const [cardFailed, setCardFailed] = useState(false);
    const verdict = (
        won ? lineFor(untimedWins, seedKey, 'verdict') : lineFor(copy.lose.reveal, seedKey, 'lose-reveal')
    ).replaceAll('{monster}', name);

    return (
        <Column className="items-center justify-center gap-4 p-4 pb-8 text-center">
            <h1 className="m-0 mt-2">
                <PixelText
                    text={won ? 'You did not text them' : 'Nothing was sent'}
                    columns={14}
                    color={won ? '#ffd23f' : '#ff8fa6'}
                    shadow="#8c1d2c"
                    size="0.1875rem"
                />
            </h1>
            <p className="m-0 max-w-[24rem] text-sm leading-snug font-bold" role="status">
                {verdict}
            </p>
            {!cardFailed && (
                <img
                    src={`/card/${seedKey}/${won ? 'win' : 'lose'}.png`}
                    width={1200}
                    height={630}
                    alt={`The share card: ${name}, ${won ? 'defeated' : 'undefeated'}.`}
                    className="aspect-[1200/630] w-full border-4 border-paper bg-paper/10 text-xs"
                    onError={() => setCardFailed(true)}
                />
            )}
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onReplay}>
                New red flags, same you
            </button>
            <p className="m-0 text-xs text-dust">built by João · @jonaspauleta</p>
        </Column>
    );
}
