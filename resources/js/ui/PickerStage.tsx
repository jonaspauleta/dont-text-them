import type { ReactNode, Ref } from 'react';

import { copy } from '../game/data.ts';
import { FLAGS_TO_PICK } from '../game/picking.ts';
import { lineFor } from './lines.ts';
import type { Clock } from './clock.ts';
import { type Cue, MonsterStage, type StageHandle } from './MonsterStage.tsx';
import { PixelText } from './PixelText.tsx';
import { previewSprite } from './preview.ts';

interface Props {
    picked: readonly string[];
    clock: Clock;
    cue: Cue | null;
    /** The part of the address that was not a monster, if the visitor came by one. */
    unknown: string | null;
    stage: Ref<StageHandle>;
    /** The effects that answer a tap. */
    effects: ReactNode;
    /** What the heading says: the premise, or what the visitor is building when it is for a friend. */
    title?: string;
}

/** The monster so far, one part to each flag picked, under the premise. */
export function PickerStage({ picked, clock, cue, unknown, stage, effects, title = copy.premise[0]! }: Props) {
    return (
        <MonsterStage ref={stage} sprite={previewSprite(picked)} clock={clock} cue={cue} ghost={picked.length === 0}>
            {effects}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2 px-4 pt-5 text-center">
                <h1 className="m-0">
                    <PixelText text={title} columns={19} color="#f4f1ea" shadow="#8c1d2c" size="0.1875rem" />
                </h1>
                {unknown !== null && (
                    <p role="status" className="m-0 text-xs font-bold text-blush">
                        {lineFor(copy.system.notFound, unknown, 'not-found')}
                    </p>
                )}
            </div>
            <p className="sr-only" role="status">{`${picked.length} of ${FLAGS_TO_PICK} flags picked`}</p>
        </MonsterStage>
    );
}
