import { describe, expect, it } from 'vite-plus/test';

import { createGovernor, MAX_PARTICLES } from './governor.ts';
import { CALM_FADE_MS, createParticles } from './particles.ts';
import { FADE_MS } from './timing.ts';

/** A field on a governor and a clock the test moves by hand, and a "random" that always says the middle. */
function field() {
    let time = 0;
    const governor = createGovernor(() => time);

    return {
        governor,
        particles: createParticles(
            governor,
            () => 0.5,
            () => time,
        ),
        at: (ms: number) => void (time = ms),
    };
}

describe('particles', () => {
    it('starts the number of particles asked for', () => {
        const { particles } = field();
        particles.burst({ kind: 'coins', x: 100, y: 200, count: 6 }, false);

        expect(particles.all).toHaveLength(6);
    });

    it('counts the particles of one burst against the next, before a frame has passed', () => {
        const { particles } = field();
        particles.burst({ kind: 'confetti', x: 0, y: 0, count: MAX_PARTICLES - 5 }, false);
        particles.burst({ kind: 'confetti', x: 0, y: 0, count: 20 }, false);

        expect(particles.all).toHaveLength(MAX_PARTICLES);
    });

    it('starts only as many as the governor allows', () => {
        const { governor, particles } = field();
        governor.setParticles(MAX_PARTICLES - 2);
        particles.burst({ kind: 'confetti', x: 100, y: 200, count: 5 }, false);

        expect(particles.all).toHaveLength(2);
    });

    it('throws coins up and lets them fall again', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'coins', x: 100, y: 200, count: 1 }, false);

        at(100);
        particles.step();
        const rising = particles.all[0]!.y;
        expect(rising).toBeLessThan(200);

        at(600);
        particles.step();
        expect(particles.all[0]!.y).toBeGreaterThan(rising);
    });

    it('lets particles die of old age and reports how many are alive', () => {
        const { governor, particles, at } = field();
        particles.burst({ kind: 'confetti', x: 0, y: 0, count: 10 }, false);
        expect(governor.stats().particles).toBe(10);

        at(100);
        particles.step();
        expect(governor.stats().particles).toBe(10);
        at(5000);
        particles.step();
        expect(particles.all).toHaveLength(0);
        expect(governor.stats().particles).toBe(0);
    });

    it('keeps calm particles where they started and only fades them', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'confetti', x: 100, y: 200, count: 4 }, true);
        const start = particles.all.map(({ x, y }) => [x, y]);

        at(200);
        particles.step();
        expect(particles.all.map(({ x, y }) => [x, y])).toEqual(start);
        expect(particles.all[0]!.age).toBe(200);
    });

    it('puts a particle where its age says, however the frames fell', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'coins', x: 100, y: 200, count: 1 }, false);
        const { vx, vy } = particles.all[0]!;

        at(400);
        particles.step();
        const once = [particles.all[0]!.x, particles.all[0]!.y];
        for (const time of [100, 250, 400]) {
            at(time);
            particles.step();
        }

        expect([particles.all[0]!.x, particles.all[0]!.y]).toEqual(once);
        expect(once[0]).toBeCloseTo(100 + vx * 400);
        expect(once[1]).toBeCloseTo(200 + vy * 400 + 0.5 * 0.0012 * 400 ** 2);
    });

    it('clears the field', () => {
        const { governor, particles } = field();
        particles.burst({ kind: 'coins', x: 0, y: 0, count: 8 }, false);
        particles.clear();

        expect(particles.all).toHaveLength(0);
        expect(governor.stats().particles).toBe(0);
    });

    it('drops half of what is alive after a slow frame', () => {
        const { governor, particles, at } = field();
        particles.burst({ kind: 'confetti', x: 0, y: 0, count: 40 }, false);
        at(10);
        particles.step();
        governor.frame(0);
        governor.frame(50);
        particles.step();

        expect(particles.all).toHaveLength(20);
    });

    it('fades the kinds a falling level switched off within half a second, and leaves the rest alone', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'coins', x: 0, y: 0, count: 3 }, false);
        particles.burst({ kind: 'confetti', x: 0, y: 0, count: 4 }, false);
        at(100);
        particles.step();
        particles.fade((kind) => kind === 'coins');

        at(100 + FADE_MS - 1);
        particles.step();
        expect(particles.all.map((particle) => particle.kind)).toEqual([
            ...Array<string>(3).fill('coins'),
            ...Array<string>(4).fill('confetti'),
        ]);
        at(100 + FADE_MS);
        particles.step();
        expect(particles.all.map((particle) => particle.kind)).toEqual(['coins', 'coins', 'coins']);
    });

    it('stops what is in the air where it is when calm comes on, and fades it', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'confetti', x: 100, y: 200, count: 5 }, false);
        at(200);
        particles.step();
        const where = particles.all.map(({ x, y }) => [x, y]);
        expect(where[0]).not.toEqual([100, 200]);

        particles.settle();
        at(200 + CALM_FADE_MS - 1);
        particles.step();
        expect(particles.all.map(({ x, y }) => [x, y])).toEqual(where);

        at(200 + CALM_FADE_MS);
        particles.step();
        expect(particles.all).toHaveLength(0);
    });

    it('does not shorten a particle that was about to end sooner anyway', () => {
        const { particles, at } = field();
        particles.burst({ kind: 'coins', x: 0, y: 0, count: 1 }, false);
        at(650);
        particles.step();
        particles.settle();

        at(699);
        particles.step();
        expect(particles.all).toHaveLength(1);
        at(700);
        particles.step();
        expect(particles.all).toHaveLength(0);
    });
});
