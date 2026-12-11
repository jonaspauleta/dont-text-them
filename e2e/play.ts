import type { Locator, Page } from '@playwright/test';

import { BASE_POWER } from '../resources/js/game/battle.ts';
import { effectiveness } from '../resources/js/game/chart.ts';
import { copy, type PlayerMove, type TypeId } from '../resources/js/game/data.ts';
import type { Phase, SessionState } from '../resources/js/game/session.ts';
import { LAST_SNAP_MS, TWIST_FALL_MS, TWIST_LINE_MS, TWIST_SILENCE_MS } from '../resources/js/ui/timing.ts';

/** Three flags in the order a visitor might tap them: two hot ones and an ambiguous one. */
export const FLAG_LABELS = [
    'Warm on Monday, ice cold on Tuesday',
    'Love-bombs you for 3 weeks',
    'Calls it a "situationship"',
];
export const SEED_KEY = 'hot-and-cold.love-bombing.situationship';

/** The twist runs this long before its button comes: the fall, the silence, each line and a beat after the last. */
export const TWIST_MS = TWIST_FALL_MS + TWIST_SILENCE_MS + copy.twist.length * TWIST_LINE_MS;

/** Opens the game with the test hooks on: time stands still until `advance` moves it. */
export async function openGame(page: Page, path = '/'): Promise<void> {
    await page.goto(`${path}${path.includes('?') ? '&' : '?'}test=1`);
    await page.waitForFunction(() => window.__game !== undefined);
}

/** Waits for the CSS animations on `locator`'s element to finish, so the box a test reads is where the element stays. */
export const animationsDone = (locator: Locator) =>
    locator.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));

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

/** The stage's canvas as a picture, two frames on, so it has been drawn since the clock last moved. */
export const stageImage = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<string>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() =>
                        resolve((document.querySelector('[aria-label=Stage] canvas') as HTMLCanvasElement).toDataURL()),
                    ),
                ),
            ),
    );

/** The points of the bottom 40% of the screen, in a 24 pixel grid, where something other than the controls is on top. */
export const coveredPoints = (page: Page, viewportHeight: number) =>
    page.evaluate((height) => {
        const controls = document.querySelector('[aria-label=Controls]')!;
        const top = height * 0.6 + 4;
        const strays: string[] = [];
        for (let y = top; y < height; y += 24) {
            for (let x = 4; x < window.innerWidth; x += 24) {
                const hit = document.elementFromPoint(x, y);
                if (hit !== null && !controls.contains(hit)) strays.push(`${x},${y}`);
            }
        }

        return strays;
    }, viewportHeight);

const damage = (move: PlayerMove, defender: TypeId) =>
    move.power === 0 ? 0 : (move.power + BASE_POWER) * effectiveness(move.type, defender);

/**
 * Plays like a visitor, through the screen's own buttons, until the session reaches `phase`. A "best" player takes the
 * move that hits hardest, a "worst" player the one that hits least and costs most urge.
 */
export const playUntil = (page: Page, phase: Phase, player: 'best' | 'worst'): Promise<void> =>
    playUntilState(page, (state) => state.phase === phase, player, phase);

/** The same, until `reached` is true of the session's state. `goal` names it when the session never gets there. */
export async function playUntilState(
    page: Page,
    reached: (state: SessionState) => boolean,
    player: 'best' | 'worst',
    goal = 'the state',
): Promise<void> {
    const controls = page.getByLabel('Controls');
    for (let turn = 0; turn < 600; turn++) {
        const state = await sessionState(page);
        if (reached(state)) return;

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
                await advance(page, TWIST_MS);
                await controls.getByRole('button', { name: 'Face it' }).click();
                break;
            case 'countdown':
                await advance(page, 5000);
                break;
            default:
                await advance(page, 500);
        }
    }
    throw new Error(`The session never reached ${goal}.`);
}
