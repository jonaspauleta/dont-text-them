import { describe, expect, it } from 'vite-plus/test';

import { createGovernor, MAX_FLASHES_PER_SECOND, MAX_PARTICLES, SLOW_FRAME_MS, SLOW_STREAK } from './governor.ts';

/** A governor on a clock the test moves by hand. */
function governed() {
    let time = 0;

    return {
        governor: createGovernor(() => time),
        at: (ms: number) => void (time = ms),
    };
}

/** Feeds the governor frames `ms` apart. */
function frames(governor: ReturnType<typeof createGovernor>, count: number, ms: number, from = 0): number {
    let timestamp = from;
    for (let n = 0; n < count; n++) governor.frame((timestamp += ms));

    return timestamp;
}

describe('flashes', () => {
    it('allows three in a second and refuses the fourth', () => {
        const { governor } = governed();

        expect(Array.from({ length: 4 }, () => governor.allow('flash'))).toEqual([true, true, true, false]);
        expect(MAX_FLASHES_PER_SECOND).toBe(3);
    });

    it('lets at most three of fifty requests in one second through', () => {
        const { governor, at } = governed();
        let granted = 0;
        for (let request = 0; request < 50; request++) {
            at(request * 19);
            if (governor.allow('flash')) granted++;
        }

        expect(granted).toBe(3);
        expect(governor.stats().flashes).toBe(3);
    });

    it('counts a rolling second, not a second that starts on the hour', () => {
        const { governor, at } = governed();
        for (const time of [0, 300, 600]) {
            at(time);
            expect(governor.allow('flash')).toBe(true);
        }
        at(900);
        expect(governor.allow('flash')).toBe(false);
        at(999);
        expect(governor.allow('flash')).toBe(false);
        at(1000);
        expect(governor.allow('flash')).toBe(true);
        at(1300);
        expect(governor.allow('flash')).toBe(true);
        expect(governor.allow('flash')).toBe(false);
    });

    it('does not count a refused flash against the next second', () => {
        const { governor, at } = governed();
        for (let request = 0; request < 10; request++) governor.allow('flash');
        at(1000);

        expect([
            governor.allow('flash'),
            governor.allow('flash'),
            governor.allow('flash'),
            governor.allow('flash'),
        ]).toEqual([true, true, true, false]);
    });

    it('reports the flashes of the last second and none once they have passed', () => {
        const { governor, at } = governed();
        governor.allow('flash');
        governor.allow('flash');
        expect(governor.stats().flashes).toBe(2);

        at(1000);
        expect(governor.stats().flashes).toBe(0);
    });
});

describe('frames', () => {
    it('reports no frames per second before a frame has come', () => {
        expect(governed().governor.stats().fps).toBe(0);
    });

    it('reports the frame rate of the last frames', () => {
        const { governor } = governed();
        frames(governor, 40, 1000 / 60);
        expect(governor.stats().fps).toBe(60);

        frames(governor, 40, 50, 5000);
        expect(governor.stats().fps).toBe(20);
    });

    it('forgets the frame before a tab was hidden, so the wait is not counted as a frame', () => {
        const { governor } = governed();
        const last = frames(governor, 10, 16);
        governor.setParticles(60);
        governor.resetFrames();
        governor.frame(last + 30_000);

        expect(governor.stats().fps).toBe(63);
        expect(governor.particleLimit()).toBe(MAX_PARTICLES);
    });

    it('counts a long stall in a visible page as a slow frame', () => {
        const { governor } = governed();
        const last = frames(governor, 10, 16);
        governor.setParticles(60);
        governor.frame(last + 600);

        expect(governor.particleLimit()).toBe(30);
    });
});

describe('the other effects', () => {
    const ambient = ['notification', 'ad', 'ticker'] as const;
    const answers = ['shake', 'slot', 'number', 'banner', 'sound'] as const;

    it('lets every effect start while frames are quick', () => {
        const { governor } = governed();
        frames(governor, 20, 16);

        for (const effect of [...ambient, ...answers]) expect(governor.allow(effect), effect).toBe(true);
    });

    it('does not shed anything but particles for a frame or two that ran long', () => {
        const { governor } = governed();
        frames(governor, 2, 50);

        for (const effect of ambient) expect(governor.allow(effect), effect).toBe(true);
    });

    it('sheds the ambient effects once frames stay stalled and no particles are left to drop', () => {
        const { governor } = governed();
        frames(governor, SLOW_STREAK + 1, 50);

        for (const effect of ambient) expect(governor.allow(effect), effect).toBe(false);
    });

    it('keeps the answers to a tap however slow the frames are', () => {
        const { governor } = governed();
        frames(governor, SLOW_STREAK * 5, 120);

        for (const effect of answers) expect(governor.allow(effect), effect).toBe(true);
    });

    it('keeps everything but particles on a steady 30 frames a second', () => {
        const { governor } = governed();
        frames(governor, SLOW_STREAK * 20, 1000 / 30);

        for (const effect of [...ambient, ...answers]) expect(governor.allow(effect), effect).toBe(true);
    });

    it('drops particles before any other effect', () => {
        const { governor } = governed();
        governor.setParticles(40);
        frames(governor, SLOW_STREAK + 1, 50);

        expect(governor.particleLimit()).toBe(20);
        for (const effect of ambient) expect(governor.allow(effect), effect).toBe(true);
    });

    it('brings them back with the first quick frame', () => {
        const { governor } = governed();
        const last = frames(governor, SLOW_STREAK + 1, 50);
        governor.frame(last + 16);

        for (const effect of ambient) expect(governor.allow(effect), effect).toBe(true);
    });
});

describe('shedding', () => {
    it('is on once the ambient effects are refused, and off with the first quick frame', () => {
        const { governor } = governed();
        expect(governor.shedding()).toBe(false);

        const last = frames(governor, SLOW_STREAK + 1, 50);
        expect(governor.shedding()).toBe(true);
        governor.frame(last + 16);
        expect(governor.shedding()).toBe(false);
    });

    it('waits for the particles to go first', () => {
        const { governor } = governed();
        governor.setParticles(40);
        frames(governor, SLOW_STREAK + 1, 50);
        expect(governor.shedding()).toBe(false);

        governor.setParticles(0);
        expect(governor.shedding()).toBe(true);
    });

    it('ends when a hidden page is shown again, as the frames start over', () => {
        const { governor } = governed();
        frames(governor, SLOW_STREAK + 1, 50);
        governor.resetFrames();

        expect(governor.shedding()).toBe(false);
    });

    it('tells a listener each time it changes, and no more often', () => {
        const { governor } = governed();
        const told: boolean[] = [];
        const stop = governor.subscribe(() => told.push(governor.shedding()));

        const last = frames(governor, SLOW_STREAK * 3, 50);
        governor.frame(last + 16);
        governor.frame(last + 32);
        stop();
        frames(governor, SLOW_STREAK + 1, 50, last + 5000);

        expect(told).toEqual([true, false]);
    });

    it('shows in the stats, which a browser test reads', () => {
        const { governor } = governed();
        frames(governor, SLOW_STREAK + 1, 50);

        expect(governor.stats().shed).toBe(true);
    });
});

describe('particles', () => {
    it('allows the whole budget while frames are quick', () => {
        const { governor } = governed();
        frames(governor, 5, SLOW_FRAME_MS);

        expect(governor.particleLimit()).toBe(MAX_PARTICLES);
        expect(governor.allowParticles(30)).toBe(30);
        expect(governor.allowParticles(MAX_PARTICLES + 20)).toBe(MAX_PARTICLES);
    });

    it('only lets the field grow up to the budget', () => {
        const { governor } = governed();
        governor.setParticles(MAX_PARTICLES - 10);

        expect(governor.allowParticles(25)).toBe(10);
        governor.setParticles(MAX_PARTICLES);
        expect(governor.allowParticles(1)).toBe(0);
    });

    it('drops half of them and starts no new ones when a frame runs over 20 ms', () => {
        const { governor } = governed();
        frames(governor, 3, 16);
        governor.setParticles(60);
        governor.frame(1000);
        governor.frame(1000 + SLOW_FRAME_MS + 1);

        expect(governor.particleLimit()).toBe(30);
        expect(governor.allowParticles(10)).toBe(0);
    });

    it('lets particles back as soon as a frame is quick again', () => {
        const { governor } = governed();
        governor.setParticles(60);
        governor.frame(0);
        governor.frame(40);
        expect(governor.particleLimit()).toBe(30);

        governor.frame(56);
        expect(governor.particleLimit()).toBe(MAX_PARTICLES);
    });

    it('reports the live particles', () => {
        const { governor } = governed();
        governor.setParticles(12);

        expect(governor.stats().particles).toBe(12);
    });
});
