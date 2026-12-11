/** The length of a play, in whole seconds the share image can carry (it takes 1 to 5999 and clamps the rest). */
export function playedSeconds(ms: number): number {
    return Math.min(5999, Math.max(1, Math.round(ms / 1000)));
}

/** Minutes and seconds the way the share card writes them: 1:05. */
export function playedTime(ms: number): string {
    const seconds = playedSeconds(ms);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
