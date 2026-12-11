/** The part of the browser's `navigator` that vibrates, on the devices that have it. */
interface Vibrator {
    vibrate?: (pattern: number) => boolean;
}

/** A short buzz. Nothing depends on it: where the device cannot vibrate, nothing happens. */
export function buzz(ms: number, device: Vibrator = navigator): void {
    device.vibrate?.(ms);
}
