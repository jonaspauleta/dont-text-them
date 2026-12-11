import { copy, type Quote } from '../game/data.ts';
import { FLAGS_TO_PICK } from '../game/picking.ts';
import { sprite } from '../sprite/data.ts';
import { Prng, seedFrom } from '../sprite/prng.ts';

const draw = (bound: number, seedKey: string, stream: string, n = 0) =>
    new Prng(seedFrom(seedKey, sprite.version, `${stream}:${n}`)).below(bound);

/** One line of `lines`, drawn by the monster's seed so the same monster always says the same thing. */
export function lineFor(lines: readonly string[], seedKey: string, stream: string, n = 0): string {
    return lines[draw(lines.length, seedKey, stream, n)]!;
}

/** The `index`th line of `lines` counted from a seeded start, so lines run in a seeded order and none repeats until all have. */
export function lineInRun(lines: readonly string[], seedKey: string, stream: string, index: number): string {
    return lines[(draw(lines.length, seedKey, stream) + index) % lines.length]!;
}

/** The line for the `ordinal`th flag shed, from 1. The last line is for the last flag. */
export function shedLine(seedKey: string, ordinal: number): string {
    if (ordinal >= FLAGS_TO_PICK) return copy.shed[copy.shed.length - 1]!;

    return lineInRun(copy.shed.slice(0, -1), seedKey, 'shed', ordinal - 1);
}

/** The line for the `count`th touch of the countdown, from 1. */
export function resetLine(seedKey: string, count: number): string {
    return lineInRun(copy.countdown.reset, seedKey, 'reset', count - 1);
}

/** The closing quote and its undercut. The owner's quote always comes with the undercut written for it. */
export function closingLines(seedKey: string): { quote: Quote; undercut: string } {
    const index = draw(copy.quotes.length, seedKey, 'quote');
    const undercut = index === 0 ? 0 : 1 + draw(copy.undercut.length - 1, seedKey, 'undercut');

    return { quote: copy.quotes[index]!, undercut: copy.undercut[undercut]! };
}
