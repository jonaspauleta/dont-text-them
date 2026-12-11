import type { Governor } from './governor.ts';
import { FADE_MS } from './timing.ts';

export type ParticleKind = 'coins' | 'confetti';

export interface Particle {
    readonly kind: ParticleKind;
    /** Where it is now, in pixels on the field: set by `step`. */
    x: number;
    y: number;
    /** Milliseconds lived so far: set by `step`. */
    age: number;
    readonly born: number;
    /** Where its flight is counted from: its start, or where calm mode stopped it. */
    fromX: number;
    fromY: number;
    /** Pixels per millisecond, and 0 for a particle that only fades. */
    vx: number;
    vy: number;
    /** Milliseconds it is drawn for, fading all the way: cut short when its layer goes. */
    life: number;
    readonly color: string;
    readonly size: number;
}

export interface Burst {
    readonly kind: ParticleKind;
    /** Where it starts, in pixels on the field. */
    readonly x: number;
    readonly y: number;
    readonly count: number;
}

/** A particle that calm mode stopped in the air fades out in this long. */
export const CALM_FADE_MS = 300;
/** Pixels per square millisecond. */
const GRAVITY = 0.0012;
const COIN_COLOURS = ['#ffd23f', '#f2dfb4'];
const CONFETTI_COLOURS = ['#e0333f', '#ffd23f', '#ff8fa6', '#f4f1ea', '#f2dfb4'];

/** A field of small squares thrown by bursts. How many may live, and when to thin them, is the governor's call. */
export interface Particles {
    readonly all: readonly Particle[];
    /** In calm mode a burst does not fly: its particles stay where they start and fade. */
    burst: (burst: Burst, calm: boolean) => void;
    /** Places every particle for the time it is now, and takes away the ones that have had their life. */
    step: () => void;
    /** Lets the particles of every kind that `keep` refuses fade out now, in the time a layer takes to fade. */
    fade: (keep: (kind: ParticleKind) => boolean) => void;
    /** Calm mode came on: what is in the air stops where it is and fades out. */
    settle: () => void;
    /** Takes every particle off the field at once. */
    clear: () => void;
    draw: (context: CanvasRenderingContext2D) => void;
}

/**
 * `now` is the game's clock. A particle's place is worked out from how long it has lived, not added up frame by frame,
 * so it is where it should be however many frames came, or none.
 */
export function createParticles(governor: Governor, random: () => number, now: () => number): Particles {
    let alive: Particle[] = [];
    const between = (low: number, high: number) => low + random() * (high - low);

    return {
        get all() {
            return alive;
        },
        burst({ kind, x, y, count }, calm) {
            const colours = kind === 'coins' ? COIN_COLOURS : CONFETTI_COLOURS;
            const spread = kind === 'coins' ? 0.12 : 0.28;
            for (let n = governor.allowParticles(count); n > 0; n--) {
                const fromX = calm ? x + between(-30, 30) : x;
                const fromY = calm ? y + between(-20, 20) : y;
                alive.push({
                    kind,
                    x: fromX,
                    y: fromY,
                    age: 0,
                    born: now(),
                    fromX,
                    fromY,
                    vx: calm ? 0 : between(-spread, spread),
                    vy: calm ? 0 : -between(0.15, kind === 'coins' ? 0.45 : 0.5),
                    life: kind === 'coins' ? 700 : 1100,
                    color: colours[Math.floor(random() * colours.length)]!,
                    size: kind === 'coins' ? 6 : between(4, 7),
                });
            }
            governor.setParticles(alive.length);
        },
        step() {
            const time = now();
            for (const particle of alive) {
                particle.age = time - particle.born;
                if (particle.vx === 0 && particle.vy === 0) continue;
                particle.x = particle.fromX + particle.vx * particle.age;
                particle.y = particle.fromY + particle.vy * particle.age + 0.5 * GRAVITY * particle.age ** 2;
            }
            alive = alive.filter((particle) => particle.age < particle.life);
            // A slow frame thins the field, oldest first.
            alive = alive.slice(Math.max(0, alive.length - governor.particleLimit()));
            governor.setParticles(alive.length);
        },
        fade(keep) {
            for (const particle of alive) {
                if (!keep(particle.kind)) particle.life = Math.min(particle.life, particle.age + FADE_MS);
            }
        },
        settle() {
            for (const particle of alive) {
                particle.fromX = particle.x;
                particle.fromY = particle.y;
                particle.vx = 0;
                particle.vy = 0;
                particle.life = Math.min(particle.life, particle.age + CALM_FADE_MS);
            }
        },
        clear() {
            alive = [];
            governor.setParticles(0);
        },
        draw(context) {
            for (const { x, y, size, color, age, life } of alive) {
                context.globalAlpha = 1 - age / life;
                context.fillStyle = color;
                context.fillRect(Math.round(x), Math.round(y), Math.round(size), Math.round(size));
            }
            context.globalAlpha = 1;
        },
    };
}
