import { copy } from '../game/data.ts';
import type { Awake } from '../live/presence.ts';
import { lineFor } from './lines.ts';
import { useAwake, useLive } from './use-live.ts';
import './live.css';

/**
 * Who else is awake, in a line beside the stage's switches. It costs no socket: the count comes back from the page's
 * own beat. Until the first beat has answered, or with no live layer at all, there is no line.
 */
export function LiveStrip({ seedKey }: { seedKey: string }) {
    const line = stripLine(useAwake(useLive()), seedKey);
    if (line === null) return null;

    return (
        <p data-testid="live-strip" className="live-strip">
            <span>{line}</span>
        </p>
    );
}

function stripLine({ count, quiet, offline }: Awake, seedKey: string): string | null {
    if (offline) return lineFor(copy.system.offline, seedKey, 'live-offline');
    if (count === null) return null;
    if (quiet) return lineFor(copy.live.quiet, seedKey, 'live-quiet');

    return lineFor(copy.live.awake, seedKey, 'live-awake').replace('{count}', count.toLocaleString('en-US'));
}
