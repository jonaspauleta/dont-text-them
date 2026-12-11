import { readFileSync } from 'node:fs';

import type { Locator, Page } from '@playwright/test';

import { BASE_POWER } from '../resources/js/game/battle.ts';
import { effectiveness } from '../resources/js/game/chart.ts';
import { copy, type PlayerMove, type TypeId } from '../resources/js/game/data.ts';
import type { Phase, SessionState } from '../resources/js/game/session.ts';
import { idleBob, spriteRgba } from '../resources/js/sprite/draw.ts';
import type { Sprite } from '../resources/js/sprite/generate.ts';
import {
    LAST_SNAP_MS,
    TWIST_FALL_MS,
    TWIST_LINE_MS,
    TWIST_SILENCE_MS,
    TWIST_WALK_MS,
} from '../resources/js/ui/timing.ts';

/** Three flags in the order a visitor might tap them: two hot ones and an ambiguous one. */
export const FLAG_LABELS = [
    'Warm on Monday, ice cold on Tuesday',
    'Love-bombs you for 3 weeks',
    'Calls it a "situationship"',
];
export const SEED_KEY = 'hot-and-cold.love-bombing.situationship';

/** The theme's ink as the browser reports a computed colour. */
export function inkColour(): string {
    const hex = /--color-ink: #([0-9a-f]{6});/.exec(readFileSync('resources/css/theme.css', 'utf8'))![1]!;
    const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

    return `rgb(${r}, ${g}, ${b})`;
}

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

/** The stage's canvas as RGBA bytes and its width, two frames on, so it has been drawn since the clock last moved. */
export const stagePixels = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<{ width: number; pixels: number[] }>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                        const canvas = document.querySelector('[aria-label=Stage] canvas') as HTMLCanvasElement;
                        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
                        resolve({ width: canvas.width, pixels: Array.from(data) });
                    }),
                ),
            ),
    );

/**
 * Lets the monster come to rest: its walk in, every blow and every lunge are over, and the clock stands where its idle
 * bob is up. Pictures of the stage taken after this one differ only in what the game drew differently, not in how the
 * monster moved.
 */
export async function atRest(page: Page): Promise<void> {
    await advance(page, TWIST_WALK_MS);
    const now = await page.evaluate(() => window.__game!.now);
    if (idleBob(now) !== 0) await advance(page, 450 - (now % 450));
}

/** Where two RGBA pictures of the same size differ: the index of each pixel that has any channel different. */
export function changedPixels(before: readonly number[], after: readonly number[]): number[] {
    const changed: number[] = [];
    for (let at = 0; at < before.length; at += 4) {
        if ([0, 1, 2, 3].some((channel) => before[at + channel] !== after[at + channel])) changed.push(at / 4);
    }

    return changed;
}

/** Where the sprite shows differently from `before` to `after`: the index of each pixel that changed. */
export function spritePixelsChanged(before: Sprite, after: Sprite): number[] {
    return changedPixels([...spriteRgba(before)], [...spriteRgba(after)]);
}

/**
 * Where the visitor's own monster stands on the stage's canvas when it is at rest and full size: the whole number each
 * sprite pixel is magnified by, and the corner of the picture. This is the stage's layout (MonsterStage.tsx) worked out
 * again, so a test knows where the pixels of a part ought to be and does not take it from where they turned up.
 */
export function standingOn(sprite: Sprite, canvas: { width: number; height: number }) {
    const scale = Math.max(1, Math.floor(Math.min(canvas.width * 0.78, canvas.height * 0.6) / sprite.width));
    const unit = Math.max(2, Math.floor(scale / 2));
    const floorY = Math.round((canvas.height * 0.8) / unit) * unit;
    const size = sprite.width * scale;

    return { scale, left: Math.round((canvas.width - size) / 2), top: floorY - size + 2 * scale };
}

/**
 * The pixels of a canvas `canvasWidth` wide that show the sprite pixels `changed` (indexes into the sprite) when the
 * monster stands as `standing` says, turned to face the other way: each sprite pixel is a square of `scale`.
 */
export function pixelsShowing(
    changed: readonly number[],
    spriteWidth: number,
    standing: ReturnType<typeof standingOn>,
    canvasWidth: number,
): number[] {
    const shown = new Set<number>();
    for (const index of changed) {
        // Facing the other way: the sprite's left is the screen's right.
        const across = standing.left + (spriteWidth - 1 - (index % spriteWidth)) * standing.scale;
        const down = standing.top + Math.floor(index / spriteWidth) * standing.scale;
        for (let y = 0; y < standing.scale; y++)
            for (let x = 0; x < standing.scale; x++) shown.add((down + y) * canvasWidth + across + x);
    }

    return [...shown].sort((a, b) => a - b);
}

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
