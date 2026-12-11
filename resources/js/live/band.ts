/**
 * A visitor's band is their UTC offset in minutes, and the "U UP?" boss of a band lives only while the band's local time
 * is 02:00 to 02:59. The server decides this for itself (`src/live/band.rs`); the page works it out the same way to know
 * when to offer the fight and how long the visitor has to wait.
 */

export const WESTERNMOST = -12 * 60;
export const EASTERNMOST = 14 * 60;
export const STEP = 15;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Whether `offset` could be a real band: a whole number of quarter hours from -12:00 to +14:00. */
export function isRealOffset(offset: number): boolean {
    return Number.isInteger(offset) && offset >= WESTERNMOST && offset <= EASTERNMOST && offset % STEP === 0;
}

/** Whether the band's local time at `utcNow` (milliseconds since the epoch) is from 02:00 to 02:59. */
export function is2am(offsetMinutes: number, utcNow: number): boolean {
    return Math.floor(mod(utcNow + offsetMinutes * MINUTE, DAY) / HOUR) === 2;
}

/** How far into its local hour the band is at `utcNow`, in seconds. */
export function secondOfHour(offsetMinutes: number, utcNow: number): number {
    return mod(utcNow + offsetMinutes * MINUTE, HOUR) / 1000;
}

/** The visitor's band at `utcNow`, from the device's time zone, which may change it with daylight saving. */
export function visitorBand(utcNow: number): number {
    return 0 - new Date(utcNow).getTimezoneOffset() || 0;
}

/**
 * When the visitor's next 2am hour starts, at or after `utcNow`. `bandAt` gives the visitor's band at any moment, so a
 * daylight saving change on the way moves the answer as it moves the clock. Every band's hour starts on a quarter hour
 * of UTC, so the search steps through those.
 */
export function nextTwoAm(utcNow: number, bandAt: (utc: number) => number): number {
    const quarter = 15 * MINUTE;
    for (let at = Math.ceil(utcNow / quarter) * quarter; at <= utcNow + 2 * DAY; at += quarter) {
        if (is2am(bandAt(at), at) && !is2am(bandAt(at - 1), at - 1)) return at;
    }
    // A time zone whose clocks skip every 2am for two days does not exist, but the answer must be a time...
    return utcNow + DAY;
}

/** The whole-hour band whose 2am hour it is at `utcNow`: where the boss is now, named simply. */
export function bossBandNow(utcNow: number): number {
    const hourOfDay = Math.floor(mod(utcNow, DAY) / HOUR);
    const offsetHours = mod(2 - hourOfDay + 12, 24) - 12;

    return offsetHours * 60;
}

/** A band as people write it: UTC, UTC+1, UTC−5, UTC+5:30. */
export function bandName(offset: number): string {
    if (offset === 0) return 'UTC';
    const sign = offset > 0 ? '+' : '−';
    const hours = Math.floor(Math.abs(offset) / 60);
    const minutes = Math.abs(offset) % 60;

    return `UTC${sign}${hours}${minutes === 0 ? '' : `:${String(minutes).padStart(2, '0')}`}`;
}

/** A wait as hours and minutes, or minutes and seconds under an hour: 5h 46m, 12m 03s. */
export function waitName(ms: number): string {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;

    return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

const mod = (value: number, by: number) => ((value % by) + by) % by;
