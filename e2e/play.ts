import { expect, type Page } from '@playwright/test';

import { BASE_POWER } from '../resources/js/game/battle.ts';
import { effectiveness } from '../resources/js/game/chart.ts';
import type { PlayerMove, TypeId } from '../resources/js/game/data.ts';
import type { Phase } from '../resources/js/game/session.ts';
import { LAST_SNAP_MS } from '../resources/js/ui/timing.ts';

/** Three flags in the order a visitor might tap them: two hot ones and an ambiguous one. */
export const FLAG_LABELS = [
    'Warm on Monday, ice cold on Tuesday',
    'Love-bombs you for 3 weeks',
    'Calls it a "situationship"',
];
export const SEED_KEY = 'hot-and-cold.love-bombing.situationship';

/** Opens the game with the test hooks on: time stands still until `advance` moves it. */
export async function openGame(page: Page, path = '/'): Promise<void> {
    await page.goto(`${path}?test=1`);
    await page.waitForFunction(() => window.__game !== undefined);
}

export const sessionState = (page: Page) => page.evaluate(() => structuredClone(window.__game!.state));
export const advance = (page: Page, ms: number) => page.evaluate((by) => window.__game!.advance(by), ms);

/** Lets the third part, once picked, stay on the stage for its beat, so the session can go on to the reveal. */
export async function landLastPart(page: Page): Promise<void> {
    await page.waitForFunction(() => window.__game!.state.picked.length === 3);
    await advance(page, LAST_SNAP_MS);
}

export async function pickFlags(page: Page): Promise<void> {
    for (const label of FLAG_LABELS) await page.getByRole('button', { name: label }).click();
}

const damage = (move: PlayerMove, defender: TypeId) =>
    move.power === 0 ? 0 : (move.power + BASE_POWER) * effectiveness(move.type, defender);

/**
 * Plays like a visitor, through the screen's own buttons, until the session reaches `phase`. A "best" player takes the
 * move that hits hardest, a "worst" player the one that hits least and costs most urge.
 */
export async function playUntil(page: Page, phase: Phase, player: 'best' | 'worst'): Promise<void> {
    const controls = page.getByLabel('Controls');
    for (let turn = 0; turn < 600; turn++) {
        const state = await sessionState(page);
        if (state.phase === phase) return;

        switch (state.phase) {
            case 'picking':
                await landLastPart(page);
                await page.waitForFunction(() => window.__game!.state.phase !== 'picking');
                break;
            case 'reveal':
                await advance(page, 700);
                await controls.getByRole('button', { name: 'Start' }).click();
                break;
            case 'ex-fight':
            case 'self-round': {
                if (state.waitingFor === 'enemy') {
                    await advance(page, 600);
                    break;
                }
                const sign = player === 'best' ? -1 : 1;
                const move = [...state.moves].sort(
                    (a, b) => sign * (damage(a, state.enemy!.type) - damage(b, state.enemy!.type)) || b.urge - a.urge,
                )[0]!;
                await controls.locator('button.chip').nth(state.moves.indexOf(move)).click();
                break;
            }
            case 'cookie-boss':
                await page.getByRole('button', { name: 'Reject all' }).click();
                break;
            case 'twist':
                await controls.getByRole('button', { name: 'Face it' }).click();
                break;
            case 'countdown':
                await advance(page, 5000);
                break;
            default:
                await advance(page, 500);
        }
    }
    expect(await sessionState(page), `never reached ${phase}`).toMatchObject({ phase });
}
