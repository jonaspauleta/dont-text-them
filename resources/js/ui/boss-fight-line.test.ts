import { expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import { type BossFightView, ENTERING } from '../live/boss-fight.ts';
import { bossFightLine } from './boss-fight-line.ts';

const SEED = 'hot-and-cold.love-bombing.situationship';
const view = (change: Partial<BossFightView>): BossFightView => ({ ...ENTERING, awake: 9, ...change });

it('says taps went unanswered ahead of an older refusal', () => {
    const line = bossFightLine(view({ refused: 'Slow down.', unconfirmed: true }), SEED);

    expect(copy.system.offline).toContain(line);
});

it('says the connection is lost ahead of an older refusal', () => {
    expect(copy.system.offline).toContain(bossFightLine(view({ refused: 'Slow down.', link: 'offline' }), SEED));
});

it('shows a refusal ahead of who is here', () => {
    expect(bossFightLine(view({ refused: 'Slow down.' }), SEED)).toBe('Slow down.');
});
