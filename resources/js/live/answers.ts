import type { BandBoss, Boss, Echoes, LiveState } from './api.ts';

/**
 * Readers for what the live endpoints answer. A body that is not the expected shape, such as an error page from the edge
 * that came back with a 200, reads as null, so the caller treats it as no answer at all.
 */
export type Reader<T> = (json: unknown) => T | null;

export const readAwake: Reader<{ awake: number }> = (json) => {
    const body = object(json);

    return body !== null && isCount(body.awake) ? { awake: body.awake } : null;
};

export const readResisted: Reader<{ resisted: number }> = (json) => {
    const body = object(json);

    return body !== null && isCount(body.resisted) ? { resisted: body.resisted } : null;
};

export const readBoss: Reader<Boss> = (json) => {
    const body = object(json);
    if (body === null) return null;
    const { offset, generation, health, max_health, hits } = body;

    return Number.isInteger(offset) && isCount(generation) && isCount(health) && isCount(max_health) && isCount(hits)
        ? { offset: offset as number, generation, health, max_health, hits }
        : null;
};

export const readState: Reader<LiveState> = (json) => {
    const body = object(json);
    if (body === null || !isCount(body.awake) || !isCount(body.resisted)) return null;
    if (body.boss === null) return { awake: body.awake, resisted: body.resisted, boss: null };
    const boss = readBandBoss(body.boss);

    return boss === null ? null : { awake: body.awake, resisted: body.resisted, boss };
};

const readBandBoss: Reader<BandBoss> = (json) => {
    const boss = readBoss(json);
    const body = object(json);
    if (boss === null || body === null || !isCount(body.awake)) return null;
    if (body.echoes === null) return { ...boss, awake: body.awake, echoes: null };
    const echoes = readEchoes(body.echoes);

    return echoes === null ? null : { ...boss, awake: body.awake, echoes };
};

const readEchoes: Reader<Echoes> = (json) => {
    const body = object(json);
    if (body === null || !isCount(body.total) || !Array.isArray(body.hits)) return null;
    const hits = body.hits.filter(
        (slot): slot is [number, number] => Array.isArray(slot) && slot.length === 2 && slot.every(isCount),
    );

    return hits.length === body.hits.length ? { total: body.total, hits } : null;
};

const object = (json: unknown): Record<string, unknown> | null =>
    typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : null;

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
