import type { ReactNode } from 'react';

import type { SessionState } from '../game/session.ts';
import { Bars } from './Bars.tsx';
import { BattleLog } from './BattleLog.tsx';

interface Props {
    session: SessionState;
    log: readonly string[];
    /** What the visitor can do now, under the bars and the log. */
    children?: ReactNode;
}

/** The bottom 40%: both bars, the last two log lines and the visitor's controls. Nothing is ever drawn over it. */
export function Panel({ session, log, children }: Props) {
    const { enemy, fight } = session;

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
            <Bars
                hp={fight?.enemyHp ?? enemy!.maxHp}
                maxHp={fight?.enemyMaxHp ?? enemy!.maxHp}
                urge={fight?.urge ?? 0}
                type={enemy!.type}
            />
            <BattleLog lines={log} />
            <div className="mt-auto">{children}</div>
        </div>
    );
}
