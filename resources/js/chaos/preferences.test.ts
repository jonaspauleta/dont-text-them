import { describe, expect, it } from 'vite-plus/test';

import { createPreferences } from './preferences.ts';

/** A media query the test can flip. */
function deviceQuery(initial: boolean) {
    const listeners = new Set<() => void>();
    const query = {
        matches: initial,
        addEventListener: (_type: 'change', listener: () => void) => void listeners.add(listener),
        removeEventListener: (_type: 'change', listener: () => void) => void listeners.delete(listener),
    };

    return {
        query,
        set: (matches: boolean) => {
            query.matches = matches;
            listeners.forEach((listener) => listener());
        },
        listening: () => listeners.size,
    };
}

describe('preferences', () => {
    it('is calm when the device asks for reduced motion', () => {
        expect(createPreferences(() => deviceQuery(true).query).calm()).toBe(true);
        expect(createPreferences(() => deviceQuery(false).query).calm()).toBe(false);
    });

    it('is calm when the visitor turns CALM on, whatever the device says', () => {
        const preferences = createPreferences(() => deviceQuery(false).query);
        preferences.setCalm(true);

        expect(preferences.calm()).toBe(true);
        preferences.setCalm(false);
        expect(preferences.calm()).toBe(false);
    });

    it('stays calm with CALM off while the device still asks for it', () => {
        const preferences = createPreferences(() => deviceQuery(true).query);
        preferences.setCalm(false);

        expect(preferences.calm()).toBe(true);
        expect(preferences.deviceCalm()).toBe(true);
    });

    it('tells the device apart from the visitor', () => {
        const preferences = createPreferences(() => deviceQuery(false).query);
        preferences.setCalm(true);

        expect(preferences.deviceCalm()).toBe(false);
    });

    it('starts with the sound on and keeps what the visitor chose', () => {
        const preferences = createPreferences(() => deviceQuery(false).query);
        expect(preferences.muted()).toBe(false);

        preferences.setMuted(true);
        expect(preferences.muted()).toBe(true);
    });

    it('tells listeners about a change, and about the device changing its mind, until they leave', () => {
        const device = deviceQuery(false);
        const preferences = createPreferences(() => device.query);
        let heard = 0;
        const leave = preferences.subscribe(() => heard++);

        preferences.setMuted(true);
        preferences.setCalm(true);
        device.set(true);
        expect(heard).toBe(3);

        leave();
        preferences.setMuted(false);
        expect(heard).toBe(3);
        expect(device.listening()).toBe(0);
    });

    it('does not tell listeners when nothing changed', () => {
        const preferences = createPreferences(() => deviceQuery(false).query);
        let heard = 0;
        preferences.subscribe(() => heard++);

        preferences.setMuted(false);
        preferences.setCalm(false);
        expect(heard).toBe(0);
    });
});
