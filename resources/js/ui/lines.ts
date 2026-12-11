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

/** What the banner says as it comes in, drawn from the monster's seed. */
export const entranceLine = (seedKey: string): string => lineFor(copy.cookieBoss.entrance, seedKey, 'entrance');

/** The line for the `tap`th escape of REJECT ALL, from 1. Four lines serve seven taps, so they run in a seeded order. */
export const rejectLine = (seedKey: string, tap: number): string =>
    lineInRun(copy.cookieBoss.reject, seedKey, 'reject', tap - 1);

/** The banner's attack after the `tap`th tap, from 1. The six attacks serve the six taps that do not catch it. */
export const attackLine = (seedKey: string, tap: number): string =>
    lineInRun(copy.cookieBoss.attacks, seedKey, 'attack', tap - 1);

/** What the banner says as it falls. */
export const defeatLine = (seedKey: string): string => lineFor(copy.cookieBoss.defeat, seedKey, 'defeat');

/** The punchline after the defeat, which is true: the page sets no cookie. */
export const NO_COOKIES_LINE: string = copy.system.privacy[0]!;

/**
 * The closing quote and its undercut. The owner's quote, with the undercut written for it, comes on the first play of a
 * page load. Later plays get one of the others, with one of the other undercuts.
 */
export function closingLines(seedKey: string, firstPlay: boolean): { quote: Quote; undercut: string } {
    const index = firstPlay ? 0 : 1 + draw(copy.quotes.length - 1, seedKey, 'quote');
    const undercut = index === 0 ? 0 : 1 + draw(copy.undercut.length - 1, seedKey, 'undercut');

    return { quote: copy.quotes[index]!, undercut: copy.undercut[undercut]! };
}

/** The verdict on a loss, drawn the way the server draws it so the page and the card say the same thing. */
export function loseVerdict(seedKey: string, monster: string): string {
    const line = copy.share.lose[new Prng(seedFrom(seedKey, sprite.version, 'verdict')).below(copy.share.lose.length)]!;

    return line.replaceAll('{monster}', monster);
}

/**
 * The verdict on a win: the line the win's share card carries, drawn the way the server draws it (`src/card/verdict.rs`)
 * so the page and the card say the same thing. A win played with a time takes the win lines that show `{time}`.
 */
export function winVerdict(seedKey: string, monster: string, time: string): string {
    const lines = copy.share.win.filter((line) => line.includes('{time}'));
    const line = lines[new Prng(seedFrom(seedKey, sprite.version, 'verdict')).below(lines.length)]!;

    return line.replaceAll('{monster}', monster).replaceAll('{time}', time);
}
