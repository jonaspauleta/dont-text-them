import { expect, type Page, test } from '@playwright/test';

import { advance, animationsDone, openGame, pickFlags, playUntil, sessionState, TWIST_MS } from './play.ts';

const INTERACTIVE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
const MIN_TARGET_PX = 44;

/**
 * Every interactive element a visitor can see on the current screen: it must have a name a screen reader can say and be
 * at least 44 by 44 pixels to tap, and, unless it is disabled, Tab must reach it and show its focus ring there.
 */
async function checkControls(page: Page, screen: string): Promise<void> {
    const controls = page.locator(INTERACTIVE).filter({ visible: true });
    const count = await controls.count();
    expect(count, `${screen} has controls`).toBeGreaterThan(0);

    const labels: string[] = [];
    const enabled = new Set<number>();
    for (let index = 0; index < count; index++) {
        const control = controls.nth(index);
        const label = `${screen}: ${await control.evaluate((element) => element.outerHTML.slice(0, 120))}`;
        labels.push(label);

        await expect(control, label).toHaveAccessibleName(/\S/);

        const box = (await control.boundingBox())!;
        expect(box.width, `${label} is wide enough`).toBeGreaterThanOrEqual(MIN_TARGET_PX);
        expect(box.height, `${label} is tall enough`).toBeGreaterThanOrEqual(MIN_TARGET_PX);

        await control.evaluate((element, at) => element.setAttribute('data-a11y-index', String(at)), index);
        if (!(await control.isDisabled())) enabled.add(index);
    }

    // Tab through the page from the top, once round and a little more, noting each control reached and its ring.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const rings = new Map<number, unknown>();
    for (let press = 0; press < count + 3; press++) {
        await page.keyboard.press('Tab');
        const reached = await page.evaluate(() => {
            const element = document.activeElement;
            const at = element?.getAttribute('data-a11y-index');
            if (element == null || at == null) return null;
            const style = getComputedStyle(element);

            return {
                at: Number(at),
                ring: {
                    visible: element.matches(':focus-visible'),
                    style: style.outlineStyle,
                    width: style.outlineWidth,
                },
            };
        });
        if (reached !== null && !rings.has(reached.at)) rings.set(reached.at, reached.ring);
    }

    for (const index of enabled) {
        expect(rings.has(index), `${labels[index]} is reached with Tab`).toBe(true);
        expect(rings.get(index), `${labels[index]} shows its focus`).toEqual({
            visible: true,
            style: 'solid',
            width: '3px',
        });
    }
}

/** The accessibility tree Chromium hands a screen reader, as name, role and the properties it announces. */
async function screenReaderTree(page: Page) {
    const session = await page.context().newCDPSession(page);
    const { nodes } = await session.send('Accessibility.getFullAXTree');
    await session.detach();

    return nodes
        .filter((node) => !node.ignored)
        .map((node) => ({
            role: node.role?.value as string,
            name: node.name?.value as string,
            value: node.value?.value,
            properties: Object.fromEntries((node.properties ?? []).map(({ name, value }) => [name, value.value])),
        }));
}

test('every control on the picker, the reveal, in the fight and the cookie boss, at the twist, the countdown and on a win can be reached, named and tapped', async ({
    page,
}) => {
    await openGame(page);
    await checkControls(page, 'the picker');

    await pickFlags(page);
    await playUntil(page, 'reveal', 'best');
    await advance(page, 700);
    await expect(page.getByRole('textbox')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await checkControls(page, 'the reveal');

    await playUntil(page, 'ex-fight', 'best');
    await advance(page, 700);
    await checkControls(page, 'the fight');

    await playUntil(page, 'cookie-boss', 'best');
    await animationsDone(page.getByRole('region', { name: 'Cookie banner' }));
    await checkControls(page, 'the cookie boss');

    await playUntil(page, 'twist', 'best');
    await advance(page, TWIST_MS);
    await expect(page.getByRole('button', { name: 'Face it' })).toBeVisible();
    await checkControls(page, 'the twist');

    await playUntil(page, 'countdown', 'best');
    await checkControls(page, 'the countdown');

    await playUntil(page, 'result-win', 'best');
    await checkControls(page, 'the win');
});

test('every control on a loss, its reveal and its result, can be reached, named and tapped', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'lose-reveal', 'worst');
    const ok = page.getByLabel('Controls').getByRole('button', { name: 'Ok' });
    await expect(ok).toBeVisible();
    await checkControls(page, 'the loss reveal');

    await ok.click();
    await playUntil(page, 'result-lose', 'worst');
    await checkControls(page, 'the loss');
});

test('a screen reader hears the log politely and reads both bars as values', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await page.getByLabel('Controls').locator('button.chip').first().click();
    const { enemyHp, enemyMaxHp, urge } = (await sessionState(page)).fight!;

    const tree = await screenReaderTree(page);

    expect(tree.find((node) => node.name === 'Log')?.properties).toMatchObject({ live: 'polite' });
    expect(tree.find((node) => node.name === 'Enemy HP' && node.role === 'progressbar')).toMatchObject({
        value: enemyHp,
        properties: { valuemin: 0, valuemax: enemyMaxHp },
    });
    expect(tree.find((node) => node.name === 'Text urge' && node.role === 'progressbar')).toMatchObject({
        value: urge,
        properties: { valuemin: 0 },
    });
});
