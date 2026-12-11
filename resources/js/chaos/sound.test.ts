import { describe, expect, it } from 'vite-plus/test';

import { createSound, TONES } from './sound.ts';

/** An audio context that only remembers what was played on it. */
function fakeContext() {
    const oscillators: { type: string; started: number; stopped: number | null; ended: (() => void) | null }[] = [];
    const param = () => ({ setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} });
    let created = 0;

    return {
        oscillators,
        created: () => created,
        make: () => {
            created++;

            return {
                currentTime: 0,
                destination: {},
                resume: () => Promise.resolve(),
                createGain: () => ({ gain: param(), connect: () => {} }),
                createOscillator: () => {
                    const entry = {
                        type: '',
                        started: -1,
                        stopped: null as number | null,
                        ended: null as (() => void) | null,
                    };
                    oscillators.push(entry);

                    return {
                        set type(value: string) {
                            entry.type = value;
                        },
                        frequency: param(),
                        connect: () => {},
                        start: (at: number) => void (entry.started = at),
                        stop: (at: number) => void (entry.stopped = at),
                        set onended(callback: (() => void) | null) {
                            entry.ended = callback;
                        },
                    };
                },
            } as never;
        },
    };
}

function soundOn(muted = false) {
    const context = fakeContext();
    const page = new EventTarget();
    const sound = createSound(context.make, () => muted, page);
    sound.listen();

    return { context, page, sound };
}

describe('sound', () => {
    it('stays silent, and creates no audio context, until the first tap', () => {
        const { context, sound } = soundOn();
        sound.play('hit');

        expect(context.created()).toBe(0);
        expect(context.oscillators).toHaveLength(0);
    });

    it.each(['pointerdown', 'keydown'])('starts at the first %s and plays from then on', (kind) => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event(kind));
        sound.play('hit');

        expect(context.created()).toBe(1);
        expect(context.oscillators).toHaveLength(TONES.hit.length);
    });

    it('makes one audio context however many taps there are', () => {
        const { context, page } = soundOn();
        for (let tap = 0; tap < 5; tap++) page.dispatchEvent(new Event('pointerdown'));

        expect(context.created()).toBe(1);
    });

    it('plays nothing while muted', () => {
        const { context, page, sound } = soundOn(true);
        page.dispatchEvent(new Event('pointerdown'));
        sound.play('crit');

        expect(context.oscillators).toHaveLength(0);
    });

    it('stops every sound that is still playing when it is cut', () => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event('pointerdown'));
        sound.play('slot');
        const playing = context.oscillators.length;
        context.oscillators[0]!.ended?.();
        sound.cut();

        expect(playing).toBeGreaterThan(1);
        expect(context.oscillators.slice(1).every((oscillator) => oscillator.stopped === 0)).toBe(true);
    });
});

describe('the sounds', () => {
    it.each(Object.entries(TONES))('%s is a short run of notes the audio API accepts', (_name, notes) => {
        expect(notes.length).toBeGreaterThan(0);
        for (const note of notes) {
            // An exponential ramp needs both ends above zero.
            expect(note.from).toBeGreaterThan(0);
            expect(note.to).toBeGreaterThan(0);
            expect(note.gain).toBeGreaterThan(0);
            expect(note.gain).toBeLessThanOrEqual(0.2);
        }
        expect(Math.max(...notes.map((note) => note.at + note.ms))).toBeLessThanOrEqual(700);
    });
});
