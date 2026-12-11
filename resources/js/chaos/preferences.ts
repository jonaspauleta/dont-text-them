import { useSyncExternalStore } from 'react';

/** The part of a media query the preferences read. */
interface MediaQuery {
    readonly matches: boolean;
    addEventListener: (type: 'change', listener: () => void) => void;
    removeEventListener: (type: 'change', listener: () => void) => void;
}

/** What the visitor chose for this visit, and what their device asks for. Nothing is stored: a reload starts over. */
export interface Preferences {
    /** The device asks for reduced motion, or the visitor turned CALM on. */
    calm: () => boolean;
    /** The device asks for reduced motion, so CALM is on and the visitor cannot turn it off. */
    deviceCalm: () => boolean;
    setCalm: (on: boolean) => void;
    muted: () => boolean;
    setMuted: (on: boolean) => void;
    subscribe: (listener: () => void) => () => void;
}

/** `reducedMotion` is asked for each time it is needed, so tests can hand in their own. */
export function createPreferences(reducedMotion: () => MediaQuery): Preferences {
    let toggled = false;
    let muted = false;
    const listeners = new Set<() => void>();
    const notify = () => listeners.forEach((listener) => listener());

    return {
        calm: () => toggled || reducedMotion().matches,
        deviceCalm: () => reducedMotion().matches,
        setCalm(on) {
            if (on === toggled) return;
            toggled = on;
            notify();
        },
        muted: () => muted,
        setMuted(on) {
            if (on === muted) return;
            muted = on;
            notify();
        },
        subscribe(listener) {
            const device = reducedMotion();
            listeners.add(listener);
            device.addEventListener('change', listener);

            return () => {
                listeners.delete(listener);
                device.removeEventListener('change', listener);
            };
        },
    };
}

export const preferences = createPreferences(() => window.matchMedia('(prefers-reduced-motion: reduce)'));

export const useCalm = (): boolean => useSyncExternalStore(preferences.subscribe, preferences.calm);
export const useDeviceCalm = (): boolean => useSyncExternalStore(preferences.subscribe, preferences.deviceCalm);
export const useMuted = (): boolean => useSyncExternalStore(preferences.subscribe, preferences.muted);
