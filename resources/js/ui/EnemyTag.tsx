import { FLAGS_TO_PICK } from '../game/picking.ts';
import type { SessionState } from '../game/session.ts';
import { monsterName } from '../sprite/name.ts';

/** A plate in the stage's corner naming the opponent: the ex with its level, or the visitor's own round. */
export function EnemyTag({ session }: { session: SessionState }) {
    const { enemy, round, seedKey } = session;
    const selfRound = session.phase === 'self-round';

    return (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 text-xs font-bold">
            <p className="m-0 border-2 border-paper/30 bg-ink/80 px-2 py-1 text-paper">
                {enemy!.name}
                {!selfRound && `, Lv. ${monsterName(seedKey!).level}`}
            </p>
            {selfRound && (
                <p className="m-0 border-2 border-paper/30 bg-ink/80 px-2 py-1 whitespace-nowrap text-gold">
                    Round {round}/{FLAGS_TO_PICK}
                </p>
            )}
        </div>
    );
}
