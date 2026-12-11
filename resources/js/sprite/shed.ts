import { drawMonster, type Sprite } from './generate.ts';
import { InvalidSeedKey, parseSeedKey } from './seed.ts';

/** The monster of `seedKey` with only the parts of `flagsRemaining` (flag ids from the key) left on it. */
export function shedSprite(seedKey: string, flagsRemaining: readonly string[]): Sprite {
    const ids = parseSeedKey(seedKey).map((flag) => flag.id);
    for (const id of flagsRemaining) {
        if (!ids.includes(id)) {
            throw new InvalidSeedKey(`"${id}" is not one of the flags in "${seedKey}".`);
        }
    }

    return drawMonster(seedKey, (flag) => flagsRemaining.includes(flag.id));
}
