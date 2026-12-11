// The seeded random source shared with the Rust renderer. Everything here is unsigned 32-bit integer
// arithmetic that wraps on overflow, so a port gives the same numbers bit for bit.

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * FNV-1a, 32-bit, over the UTF-8 bytes of `text`: start at 0x811c9dc5, and for each byte XOR it in, then multiply by
 * 0x01000193 modulo 2^32.
 */
export function fnv1a32(text: string): number {
    let hash = FNV_OFFSET;
    for (const byte of new TextEncoder().encode(text)) {
        hash = Math.imul(hash ^ byte, FNV_PRIME) >>> 0;
    }

    return hash;
}

/**
 * The starting state for one use of a monster's randomness: FNV-1a of `{version}:{stream}:{seedKey}`, with the
 * version in decimal. Each use (the sprite, the name, the fight) names its own stream, so their draws are independent.
 */
export function seedFrom(seedKey: string, version: number, stream: string): number {
    return fnv1a32(`${version}:${stream}:${seedKey}`);
}

/**
 * Mulberry32. Each draw adds 0x6d2b79f5 to the state, then mixes a copy of it:
 *
 *     t = state
 *     t = (t ^ (t >>> 15)) * (t | 1)
 *     t = t ^ (t + (t ^ (t >>> 7)) * (t | 61))
 *     return t ^ (t >>> 14)
 *
 * where every addition and multiplication wraps modulo 2^32.
 */
export class Prng {
    state: number;

    constructor(seed: number) {
        this.state = seed >>> 0;
    }

    next(): number {
        this.state = (this.state + 0x6d2b79f5) >>> 0;
        let t = this.state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return (t ^ (t >>> 14)) >>> 0;
    }

    /** A whole number from 0 to `bound - 1`: the next draw modulo `bound`. */
    below(bound: number): number {
        if (!Number.isInteger(bound) || bound < 1 || bound > 0xffffffff) {
            throw new RangeError(`below() needs a whole number from 1 to 2^32 - 1, not ${bound}.`);
        }

        return this.next() % bound;
    }
}
