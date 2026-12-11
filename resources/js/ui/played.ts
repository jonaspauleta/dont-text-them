/** The length of a play in whole seconds. A play that took no time at all still reads as one second. */
export function wholeSeconds(ms: number): number {
    return Math.max(1, Math.round(ms / 1000));
}

/** The longest time the share image writes: 99:59. */
const LONGEST_CARD_SECONDS = 5999;

/** The seconds to ask the share image for, or none for a play longer than it writes: it then names no time at all. */
export function cardSeconds(ms: number): number | null {
    const seconds = wholeSeconds(ms);

    return seconds <= LONGEST_CARD_SECONDS ? seconds : null;
}

/** Minutes and seconds the way the share card writes them: 1:05. A long play keeps counting minutes: 120:00. */
export function playedTime(ms: number): string {
    const seconds = wholeSeconds(ms);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
