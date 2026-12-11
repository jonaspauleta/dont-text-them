import { expect, type Page, test } from '@playwright/test';

import { advance, openGame, pickFlags, playUntil, sessionState } from './play.ts';

const INTERACTIVE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
const MIN_TARGET_PX = 44;

/**
 * Every interactive element a visitor can see on the current screen: tabbed to, it must show its focus ring, it must
 * have a name a screen reader can say, and it must be at least 44 by 44 pixels to tap.
 */
async function checkControls(page: Page, screen: string): Promise<void> {
    const controls = page.locator(INTERACTIVE).filter({ visible: true });
    const count = await controls.count();
    expect(count, `${screen} has controls`).toBeGreaterThan(0);

    // A key press first, so the browser treats the focus that follows as keyboard focus and shows its ring.
    await page.keyboard.press('Shift');
    for (let index = 0; index < count; index++) {
        const control = controls.nth(index);
        const label = `${screen}: ${await control.evaluate((element) => element.outerHTML.slice(0, 120))}`;

        await expect(control, label).toHaveAccessibleName(/\S/);

        const box = (await control.boundingBox())!;
        expect(Math.round(box.width), `${label} is wide enough`).toBeGreaterThanOrEqual(MIN_TARGET_PX);
        expect(Math.round(box.height), `${label} is tall enough`).toBeGreaterThanOrEqual(MIN_TARGET_PX);

        await control.focus();
        const ring = await control.evaluate((element) => {
            const style = getComputedStyle(element);

            return { visible: element.matches(':focus-visible'), style: style.outlineStyle, width: style.outlineWidth };
        });
        expect(ring, `${label} shows its focus`).toEqual({ visible: true, style: 'solid', width: '3px' });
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

test('every control on the picker, in the fight and on the result can be reached, named and tapped', async ({
    page,
}) => {
    await openGame(page);
    await checkControls(page, 'the picker');

    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await advance(page, 700);
    await checkControls(page, 'the fight');

    await playUntil(page, 'result-win', 'best');
    await checkControls(page, 'the result');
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
