import { type Flag, flags } from '../game/data.ts';

/** Raised for a seed key that is not three known, different flag ids in order. */
export class InvalidSeedKey extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'InvalidSeedKey';
    }
}

const FLAGS_PER_MONSTER = 3;
const SEPARATOR = '.';
const flagsById = new Map(flags.map((flag) => [flag.id, flag]));

// Plain code-unit order: ids are ASCII, so this matches a byte-wise sort in Rust. Never localeCompare.
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The seed key for three flag ids in any order: the ids sorted and joined with dots. */
export function buildSeedKey(flagIds: readonly string[]): string {
    knownFlags(flagIds, flagIds.join(', '));
    if (new Set(flagIds).size !== flagIds.length) {
        throw new InvalidSeedKey(`Flags must be different: "${flagIds.join(', ')}".`);
    }

    return [...flagIds].sort(byId).join(SEPARATOR);
}

/** The three flags of a seed key, in key order. Unknown, repeated, missing or unsorted ids are rejected. */
export function parseSeedKey(seedKey: string): readonly Flag[] {
    const ids = seedKey.split(SEPARATOR);
    const known = knownFlags(ids, seedKey);
    if (ids.some((id, index) => index > 0 && byId(ids[index - 1]!, id) >= 0)) {
        throw new InvalidSeedKey(`Flags must be different and in alphabetical order: "${seedKey}".`);
    }

    return known;
}

/** The flags of exactly three known ids. `source` names the input in error messages. */
function knownFlags(ids: readonly string[], source: string): Flag[] {
    if (ids.length !== FLAGS_PER_MONSTER) {
        throw new InvalidSeedKey(`A seed key has ${FLAGS_PER_MONSTER} flag ids, not ${ids.length}: "${source}".`);
    }

    // Array.from visits empty slots of a sparse array, which map would skip.
    return Array.from(ids, (id) => {
        const flag = flagsById.get(id);
        if (flag === undefined) {
            throw new InvalidSeedKey(`Unknown flag "${id}" in "${source}".`);
        }

        return flag;
    });
}

/** Every seed key, 2,024 of them, in alphabetical order. */
export function allSeedKeys(): string[] {
    const ids = flags.map((flag) => flag.id).sort(byId);
    const keys: string[] = [];
    for (let a = 0; a < ids.length; a++) {
        for (let b = a + 1; b < ids.length; b++) {
            for (let c = b + 1; c < ids.length; c++) {
                keys.push([ids[a], ids[b], ids[c]].join(SEPARATOR));
            }
        }
    }

    return keys;
}

/** `count` keys spread evenly over `allSeedKeys()`: for i from 0, the key at index floor(i * 2024 / count). */
export function sampleSeedKeys(count: number): string[] {
    const keys = allSeedKeys();

    return Array.from({ length: count }, (_, i) => keys[Math.floor((i * keys.length) / count)]!);
}
