import { flags } from './data.ts';

export const FLAGS_TO_PICK = 3;

const knownFlags = new Set(flags.map((flag) => flag.id));

/** The flags after `flagId` is picked: `picked` itself when the id is unknown or already picked, or all three are in. */
export function addFlag(picked: readonly string[], flagId: string): readonly string[] {
    return picked.length >= FLAGS_TO_PICK || !knownFlags.has(flagId) || picked.includes(flagId)
        ? picked
        : [...picked, flagId];
}
