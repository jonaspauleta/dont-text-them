import { flags } from '../game/data.ts';
import { drawMonster, type Sprite } from '../sprite/generate.ts';
import { buildSeedKey } from '../sprite/seed.ts';

const FLAGS_PER_MONSTER = 3;

/**
 * The monster as far as the visitor has built it: the parts of the flags picked, on a body and face that need a whole
 * key. The key is filled out with flags of the first pick's type, so that body is the one most picks end on.
 */
export function previewSprite(picked: readonly string[]): Sprite {
    const type = flags.find((flag) => flag.id === picked[0])?.type;
    const fillers = [...flags.filter((flag) => flag.type === type), ...flags]
        .map((flag) => flag.id)
        .filter((id) => !picked.includes(id));
    const ids = [...picked, ...new Set(fillers)].slice(0, FLAGS_PER_MONSTER);

    return drawMonster(buildSeedKey(ids), (flag) => picked.includes(flag.id));
}
