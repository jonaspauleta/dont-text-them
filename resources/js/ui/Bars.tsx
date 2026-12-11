import type { TypeId } from '../game/data.ts';
import { MAX_URGE } from '../game/battle.ts';
import { sprite } from '../sprite/data.ts';

interface Props {
    hp: number;
    maxHp: number;
    urge: number;
    /** Colours the health bar. */
    type: TypeId;
}

/** The only two numbers in the game: the opponent's health and the visitor's text urge, as the reducer has them. */
export function Bars({ hp, maxHp, urge, type }: Props) {
    return (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(7.5rem,100%),1fr))] gap-x-3 gap-y-1">
            <Meter label="Enemy HP" value={hp} max={maxHp} color={sprite.palettes[type][1]!} />
            <Meter label="Text urge" value={urge} max={MAX_URGE} color="var(--color-flag)" />
        </div>
    );
}

function Meter({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
    return (
        <div>
            <div className="flex items-baseline justify-between gap-1 text-[0.6875rem] leading-snug font-bold tracking-wider uppercase">
                <span>{label}</span>
                <span className="tabular-nums">
                    {value}/{max}
                </span>
            </div>
            <div
                className="meter"
                role="progressbar"
                aria-label={label}
                aria-valuenow={value}
                aria-valuemin={0}
                aria-valuemax={max}
            >
                <span style={{ width: `${(value / max) * 100}%`, background: color }} />
            </div>
        </div>
    );
}
