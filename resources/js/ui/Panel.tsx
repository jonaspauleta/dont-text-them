import type { ReactNode } from 'react';

import type { SessionState } from '../game/session.ts';
import { Bars } from './Bars.tsx';
import { BattleLog } from './BattleLog.tsx';
import './panel.css';

interface Props {
    session: SessionState;
    log: readonly string[];
    /** What sits beside the bars: BLOCK, in a fight. */
    aside?: ReactNode;
    /** What the visitor can do now, under the bars and the log. */
    children?: ReactNode;
}

/** The bottom 40%: both bars, the last two log lines and the visitor's controls. Nothing is ever drawn over it. */
export function Panel({ session, log, aside, children }: Props) {
    const { enemy, fight } = session;

    return (
        <div className="panel">
            <div className="panel-bars">
                <Bars
                    hp={fight?.enemyHp ?? enemy!.maxHp}
                    maxHp={fight?.enemyMaxHp ?? enemy!.maxHp}
                    urge={fight?.urge ?? 0}
                    type={enemy!.type}
                />
            </div>
            <div className="panel-log">
                <BattleLog lines={log} />
            </div>
            <div className="panel-main">{children}</div>
            {/* Last in the page's order, where BLOCK has always been: the panel's grid sets it beside the bars. */}
            {aside && <div className="panel-aside">{aside}</div>}
        </div>
    );
}
