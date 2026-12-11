import { Prng } from '../sprite/prng.ts';
import { flags } from './data.ts';

export const FLAGS_TO_PICK = 3;

const knownFlags = new Set(flags.map((flag) => flag.id));

/** The flags after `flagId` is picked: `picked` itself when the id is unknown or already picked, or all three are in. */
export function addFlag(picked: readonly string[], flagId: string): readonly string[] {
    return picked.length >= FLAGS_TO_PICK || !knownFlags.has(flagId) || picked.includes(flagId)
        ? picked
        : [...picked, flagId];
}

/** The picks filled up to `FLAGS_TO_PICK` with flags drawn from `seed`. */
export function completePicks(picked: readonly string[], seed: number): readonly string[] {
    const random = new Prng(seed);
    const all = [...picked];
    while (all.length < FLAGS_TO_PICK) {
        const left = flags.filter((flag) => !all.includes(flag.id));
        all.push(left[random.below(left.length)]!.id);
    }

    return all;
}
