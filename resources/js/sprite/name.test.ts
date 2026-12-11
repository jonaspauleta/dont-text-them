import { describe, expect, it } from 'vite-plus/test';

import { monsterName } from './name.ts';
import { allSeedKeys, parseSeedKey } from './seed.ts';

describe('monsterName', () => {
    it('gives the same name and level for the same key', () => {
        const seedKey = 'love-bombing.situationship.youre-angry';

        expect(monsterName(seedKey)).toEqual(monsterName(seedKey));
    });

    it('joins one flag adjective to the archetype of another flag, with a level from 1 to 99', () => {
        const levels = new Set<number>();
        for (const seedKey of allSeedKeys()) {
            const flags = parseSeedKey(seedKey);
            const { name, level } = monsterName(seedKey);
            const pairs = flags.flatMap((adjective) =>
                flags
                    .filter((other) => other !== adjective)
                    .map((other) => `THE ${adjective.adjective} ${other.archetype.slice('THE '.length)}`),
            );

            expect(pairs, seedKey).toContain(name);
            expect(Number.isInteger(level) && level >= 1 && level <= 99, seedKey).toBe(true);
            levels.add(level);
        }

        expect(levels.size).toBe(99);
    });
});
