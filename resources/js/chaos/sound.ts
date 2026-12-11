import { preferences } from './preferences.ts';

/** One note of a sound effect: a pitch that slides from `from` to `to` Hz and fades out over `ms`, starting `at` ms in. */
interface Note {
    readonly wave: OscillatorType;
    readonly from: number;
    readonly to: number;
    readonly at: number;
    readonly ms: number;
    readonly gain: number;
}

/** Every sound the game makes, synthesised from oscillators. There are no audio files. */
export const TONES = {
    pick: [{ wave: 'square', from: 520, to: 780, at: 0, ms: 60, gain: 0.07 }],
    hit: [
        { wave: 'square', from: 220, to: 80, at: 0, ms: 90, gain: 0.1 },
        { wave: 'triangle', from: 120, to: 50, at: 0, ms: 140, gain: 0.12 },
    ],
    crit: [
        { wave: 'sawtooth', from: 400, to: 90, at: 0, ms: 120, gain: 0.1 },
        { wave: 'square', from: 880, to: 1320, at: 60, ms: 100, gain: 0.07 },
    ],
    miss: [{ wave: 'triangle', from: 300, to: 150, at: 0, ms: 160, gain: 0.1 }],
    coin: [
        { wave: 'square', from: 988, to: 988, at: 0, ms: 60, gain: 0.05 },
        { wave: 'square', from: 1318, to: 1318, at: 60, ms: 110, gain: 0.05 },
    ],
    heal: [{ wave: 'triangle', from: 440, to: 880, at: 0, ms: 200, gain: 0.1 }],
    urge: [{ wave: 'sawtooth', from: 160, to: 240, at: 0, ms: 140, gain: 0.07 }],
    relief: [{ wave: 'triangle', from: 660, to: 330, at: 0, ms: 260, gain: 0.09 }],
    slot: [
        ...[0, 60, 120, 180, 240, 300].map((at, tick) => ({
            wave: 'square' as const,
            from: 700 + tick * 60,
            to: 600 + tick * 60,
            at,
            ms: 40,
            gain: 0.05,
        })),
        { wave: 'triangle', from: 1100, to: 1100, at: 380, ms: 160, gain: 0.09 },
    ],
    level: [523, 659, 784, 1047].map((pitch, step) => ({
        wave: 'square' as const,
        from: pitch,
        to: pitch,
        at: step * 90,
        ms: step === 3 ? 180 : 90,
        gain: 0.06,
    })),
    ping: [
        { wave: 'triangle', from: 1200, to: 1200, at: 0, ms: 80, gain: 0.06 },
        { wave: 'triangle', from: 900, to: 900, at: 100, ms: 120, gain: 0.06 },
    ],
} as const satisfies Record<string, readonly Note[]>;

export type Sfx = keyof typeof TONES;

/** The corners of the Web Audio API that the sounds use. */
interface Param {
    setValueAtTime: (value: number, at: number) => unknown;
    exponentialRampToValueAtTime: (value: number, at: number) => unknown;
}
interface Voice {
    type: OscillatorType;
    frequency: Param;
    onended: (() => void) | null;
    connect: (node: unknown) => unknown;
    start: (at: number) => void;
    stop: (at: number) => void;
}
interface Gain {
    gain: Param;
    connect: (node: unknown) => unknown;
}
export interface AudioContextLike {
    /** Only a context that is `running` makes a sound: a browser starts one suspended until a tap lets it. */
    readonly state: string;
    readonly currentTime: number;
    readonly destination: unknown;
    createOscillator: () => Voice;
    createGain: () => Gain;
    resume: () => Promise<void>;
}

export interface Sound {
    /** Starts waiting for a tap or key press to start the audio. Nothing makes a sound before one, and asking twice does nothing. */
    listen: () => void;
    play: (sfx: Sfx) => void;
    /** Stops every sound that is still playing. */
    cut: () => void;
}

/** The most sounds kept for a context that is still starting: a tap's own answer, not a backlog. */
const MAX_WAITING = 8;

/**
 * `makeContext` is only called at the first tap. A touch allows sound to start when it lifts, not when it lands, and a
 * browser may refuse the first try, so every tap asks again whenever the context is not running: at the start, and again
 * after the browser took the audio away (an app switch, a call). Sounds asked for while a try is still pending (the tap's
 * own answer, usually) wait for it, and are dropped if it fails.
 */
export function createSound(makeContext: () => AudioContextLike, isMuted: () => boolean, page?: EventTarget): Sound {
    let context: AudioContextLike | null = null;
    let listening = false;
    const playing = new Set<Voice>();
    let resuming = 0;
    let waiting: Sfx[] = [];

    const settle = (asked: AudioContextLike) => {
        resuming--;
        const queued = waiting;
        if (asked.state === 'running') {
            waiting = [];
            queued.forEach(sing);
        } else if (resuming === 0) {
            waiting = [];
        }
    };
    const start = () => {
        context ??= makeContext();
        if (context.state === 'running') return;
        const asked = context;
        resuming++;
        asked.resume().then(
            () => settle(asked),
            // Not allowed yet: the next tap tries again.
            () => settle(asked),
        );
    };
    const sing = (sfx: Sfx) => {
        if (context === null || context.state !== 'running' || isMuted()) return;
        const { destination, currentTime } = context;
        for (const note of TONES[sfx] as readonly Note[]) {
            const begin = currentTime + note.at / 1000;
            const end = begin + note.ms / 1000;
            const voice = context.createOscillator();
            const level = context.createGain();
            voice.type = note.wave;
            voice.frequency.setValueAtTime(note.from, begin);
            voice.frequency.exponentialRampToValueAtTime(note.to, end);
            level.gain.setValueAtTime(note.gain, begin);
            level.gain.exponentialRampToValueAtTime(0.0001, end);
            voice.connect(level);
            level.connect(destination);
            voice.onended = () => playing.delete(voice);
            voice.start(begin);
            voice.stop(end + 0.02);
            playing.add(voice);
        }
    };

    return {
        listen() {
            if (listening) return;
            listening = true;
            TAPS.forEach((tap) => (page ?? window).addEventListener(tap, start));
        },
        play(sfx) {
            if (context !== null && context.state !== 'running' && resuming > 0 && !isMuted()) {
                waiting = [...waiting, sfx].slice(-MAX_WAITING);

                return;
            }
            sing(sfx);
        },
        cut() {
            waiting = [];
            playing.forEach((voice) => voice.stop(0));
            playing.clear();
        },
    };
}

const TAPS = ['pointerup', 'keydown'] as const;

/** The page's own sound. */
export const sound = createSound(
    () => new AudioContext() as unknown as AudioContextLike,
    () => preferences.muted(),
);
