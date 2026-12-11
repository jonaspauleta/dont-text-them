import { flags } from '../game/data.ts';
import { FLAGS_TO_PICK } from '../game/picking.ts';
import { sprite } from '../sprite/data.ts';
import { drawMonster, generateSprite, type Sprite } from '../sprite/generate.ts';
import { buildSeedKey } from '../sprite/seed.ts';

/**
 * The monster as far as the visitor has built it. Each flag fills the next slot the moment it is picked and keeps it, so
 * a part never moves while the others arrive. The reveal goes dark and then shows the canonical monster, whose parts sit
 * where its sorted key puts them, so a part may change slot at that cut. Body and face need a whole key, so it is filled out with flags of the first pick's type.
 */
export function previewSprite(picked: readonly string[]): Sprite {
    if (picked.length >= FLAGS_TO_PICK) return generateSprite(buildSeedKey(picked.slice(0, FLAGS_TO_PICK)));

    const type = flags.find((flag) => flag.id === picked[0])?.type;
    const fillers = [...flags.filter((flag) => flag.type === type), ...flags]
        .map((flag) => flag.id)
        .filter((id) => !picked.includes(id));
    const ids = [...picked, ...new Set(fillers)].slice(0, FLAGS_TO_PICK);
    const placed = new Map(picked.map((id, n) => [id, sprite.slots[n]!]));

    return drawMonster(buildSeedKey(ids), (flag) => placed.has(flag.id), placed);
}
