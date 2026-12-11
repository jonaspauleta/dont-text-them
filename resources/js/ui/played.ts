/** The length of a play in whole seconds. A play that took no time at all still reads as one second. */
export function wholeSeconds(ms: number): number {
    return Math.max(1, Math.round(ms / 1000));
}

/** The seconds to ask the share image for: it takes 1 to 5999 and clamps the rest, so the page asks for no more. */
export function cardSeconds(ms: number): number {
    return Math.min(5999, wholeSeconds(ms));
}

/** Minutes and seconds the way the share card writes them: 1:05. A long play keeps counting minutes: 120:00. */
export function playedTime(ms: number): string {
    const seconds = wholeSeconds(ms);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
