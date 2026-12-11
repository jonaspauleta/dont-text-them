import { describe, expect, it } from 'vite-plus/test';

import { createSound, TONES } from './sound.ts';

/** An audio context that only remembers what was played on it. */
function fakeContext(resumes: (attempt: number) => Promise<'running' | 'suspended'> = async () => 'running') {
    const oscillators: { type: string; started: number; stopped: number | null; ended: (() => void) | null }[] = [];
    const param = () => ({ setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} });
    let created = 0;
    let resumed = 0;
    let latest: { state: string } | null = null;

    return {
        /** The browser takes the audio away, as it does when the visitor switches to another app. */
        interrupt: () => void (latest!.state = 'suspended'),
        resumed: () => resumed,
        oscillators,
        created: () => created,
        make: () => {
            created++;

            const context = {
                currentTime: 0,
                destination: {},
                state: 'suspended',
                resume: async () => {
                    context.state = await resumes(++resumed);
                },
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
            };

            latest = context;

            return context as never;
        },
    };
}

/** Lets what the page does after a tap, which is asked of the audio context and answered later, finish. */
const settled = () => new Promise<void>((done) => setTimeout(done, 0));

function soundOn(muted = false, context = fakeContext()) {
    const page = new EventTarget();
    const sound = createSound(context.make, () => muted, page);
    sound.listen();

    return { context, page, sound };
}

describe('sound', () => {
    it('stays silent, and creates no audio context, until the first tap', () => {
        const { context, page, sound } = soundOn();
        sound.play('hit');
        page.dispatchEvent(new Event('pointerdown'));

        expect(context.created()).toBe(0);
        expect(context.oscillators).toHaveLength(0);
    });

    it.each(['pointerup', 'keydown'])('starts at the first %s and plays from then on', async (kind) => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event(kind));
        await settled();
        sound.play('hit');

        expect(context.created()).toBe(1);
        expect(context.oscillators).toHaveLength(TONES.hit.length);
    });

    it('makes one audio context however many taps there are', async () => {
        const { context, page } = soundOn();
        for (let tap = 0; tap < 5; tap++) {
            page.dispatchEvent(new Event('pointerup'));
            await settled();
        }

        expect(context.created()).toBe(1);
        expect(context.resumed()).toBe(1);
    });

    it('stays silent while the browser keeps the audio context suspended', async () => {
        const { context, page, sound } = soundOn(
            false,
            fakeContext(async () => 'suspended'),
        );
        page.dispatchEvent(new Event('pointerup'));
        await settled();
        sound.play('hit');

        expect(context.oscillators).toHaveLength(0);
    });

    it('tries again at the next tap when the browser refused to resume', async () => {
        const refusing = fakeContext(async (attempt) => {
            if (attempt === 1) throw new Error('not allowed to start');

            return 'running';
        });
        const { context, page, sound } = soundOn(false, refusing);
        page.dispatchEvent(new Event('pointerup'));
        await settled();
        sound.play('hit');
        expect(context.oscillators).toHaveLength(0);

        page.dispatchEvent(new Event('pointerup'));
        await settled();
        sound.play('hit');

        expect(context.created()).toBe(1);
        expect(context.resumed()).toBe(2);
        expect(context.oscillators).toHaveLength(TONES.hit.length);
    });

    it('keeps listening until the audio really runs, and asks no more while it does', async () => {
        const slow = fakeContext(async (attempt) => (attempt < 3 ? 'suspended' : 'running'));
        const { context, page } = soundOn(false, slow);
        for (let tap = 0; tap < 5; tap++) {
            page.dispatchEvent(new Event('pointerup'));
            await settled();
        }

        expect(context.resumed()).toBe(3);
    });

    it('brings the audio back at the next tap after the browser took it away', async () => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event('pointerup'));
        await settled();
        sound.play('hit');
        const before = context.oscillators.length;

        context.interrupt();
        sound.play('hit');
        expect(context.oscillators).toHaveLength(before);

        page.dispatchEvent(new Event('keydown'));
        await settled();
        sound.play('hit');

        expect(context.created()).toBe(1);
        expect(context.resumed()).toBe(2);
        expect(context.oscillators).toHaveLength(before + TONES.hit.length);
    });

    it('plays the sound of the tap that starts the audio once the audio runs', async () => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event('pointerup'));
        sound.play('hit');
        expect(context.oscillators).toHaveLength(0);

        await settled();

        expect(context.oscillators).toHaveLength(TONES.hit.length);
    });

    it('drops the sounds it waited for when the browser refuses to start the audio', async () => {
        const refusing = fakeContext(async (attempt) => {
            if (attempt === 1) throw new Error('not allowed to start');

            return 'running';
        });
        const { context, page, sound } = soundOn(false, refusing);
        page.dispatchEvent(new Event('pointerup'));
        sound.play('hit');
        await settled();
        page.dispatchEvent(new Event('pointerup'));
        await settled();

        expect(context.oscillators).toHaveLength(0);
    });

    it('does not play what was waiting if it was muted meanwhile', async () => {
        let muted = false;
        const context = fakeContext();
        const page = new EventTarget();
        const sound = createSound(context.make, () => muted, page);
        sound.listen();
        page.dispatchEvent(new Event('pointerup'));
        sound.play('hit');
        muted = true;
        await settled();
        expect(context.oscillators).toHaveLength(0);
    });

    it('does not play what was waiting if the sound was cut meanwhile', async () => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event('pointerup'));
        sound.play('hit');
        sound.cut();
        await settled();

        expect(context.oscillators).toHaveLength(0);
    });

    it('plays nothing while muted', async () => {
        const { context, page, sound } = soundOn(true);
        page.dispatchEvent(new Event('pointerup'));
        await settled();
        sound.play('crit');

        expect(context.oscillators).toHaveLength(0);
    });

    it('stops every sound that is still playing when it is cut', async () => {
        const { context, page, sound } = soundOn();
        page.dispatchEvent(new Event('pointerup'));
        await settled();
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
