import { copy } from '../game/data.ts';
import type { BossFightView } from '../live/boss-fight.ts';
import { lineFor } from './lines.ts';

/**
 * What the boss fight's panel says: the lost connection or taps that got no answer first, since a refusal may be older
 * than either, then a refusal, then who is here.
 */
export function bossFightLine(
    { refused, link, unconfirmed, awake, quiet }: BossFightView,
    seedKey: string,
): string | null {
    if (link === 'offline' || unconfirmed) return lineFor(copy.system.offline, seedKey, 'live-offline');
    if (refused !== null) return refused;
    if (awake === null) return null;
    if (quiet) return lineFor(copy.live.quiet, seedKey, 'live-quiet');

    return lineFor(copy.live.awake, seedKey, 'live-awake').replace('{count}', awake.toLocaleString('en-US'));
}
