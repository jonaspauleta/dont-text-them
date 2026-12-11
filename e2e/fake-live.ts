import type { Page } from '@playwright/test';

/** A boss as the server sends it, in the band at `offset`. */
const boss = (offset: number, health = 2_400) => ({
    offset,
    generation: 1,
    health,
    max_health: 2_400,
    hits: 2_400 - health,
});

/**
 * Answers the live endpoints in the browser, so a test decides who is awake and what the boss is, and the page's clock
 * and time zone decide whether it is 2am. Returns the hits the page sends, as `path count`, each checked to carry the id
 * the page beats with.
 */
export async function fakeLive(
    page: Page,
    { awake = 1_204, band = null as number | null, echoes = null as object | null },
) {
    const hits: string[] = [];
    let beatId: unknown = null;
    await page.route('**/api/live/beat', (route) => {
        beatId = (route.request().postDataJSON() as { id: unknown }).id;

        return route.fulfill({ json: { awake } });
    });
    await page.route('**/api/live/resisted', (route) => route.fulfill({ json: { resisted: 1 } }));
    await page.route('**/api/live/state?*', (route) => {
        const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
        const up = band !== null && offset === band;

        return route.fulfill({
            json: { awake, resisted: 1, boss: up ? { ...boss(offset), awake, echoes } : null },
        });
    });
    await page.route('**/api/live/uup/*/hits', (route) => {
        const request = route.request();
        const { id, count } = request.postDataJSON() as { id: string; count: number };
        hits.push(`${new URL(request.url()).pathname} ${id === beatId ? count : `another id: ${id}`}`);

        return route.fulfill({ json: boss(Number(request.url().split('/').at(-2)), 2_390) });
    });

    return hits;
}
