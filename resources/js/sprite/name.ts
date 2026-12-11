import { sprite } from './data.ts';
import { Prng, seedFrom } from './prng.ts';
import { parseSeedKey } from './seed.ts';

export interface MonsterName {
    readonly name: string;
    readonly level: number;
}

/** The randomness stream the name draws from (see `seedFrom`). */
export const NAME_STREAM = 'name';

const MAX_LEVEL = 99;

/**
 * "THE {adjective} {archetype}" from two different flags of the key, plus a level from 1 to 99. A generator seeded with
 * `seedFrom(seedKey, version, 'name')` draws, in order: the adjective's key position a = below(3), the archetype's
 * position (a + 1 + below(2)) mod 3, and the level 1 + below(99). The archetype loses its leading "THE ".
 */
export function monsterName(seedKey: string): MonsterName {
    const flags = parseSeedKey(seedKey);
    const random = new Prng(seedFrom(seedKey, sprite.version, NAME_STREAM));
    const adjective = random.below(flags.length);
    const archetype = (adjective + 1 + random.below(flags.length - 1)) % flags.length;
    const level = 1 + random.below(MAX_LEVEL);

    return {
        name: `THE ${flags[adjective]!.adjective} ${flags[archetype]!.archetype.replace(/^THE /, '')}`,
        level,
    };
}
