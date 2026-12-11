import copyJson from '../../data/copy.json' with { type: 'json' };
import flagsJson from '../../data/flags.json' with { type: 'json' };
import movesJson from '../../data/moves.json' with { type: 'json' };
import typesJson from '../../data/types.json' with { type: 'json' };

export type TypeId = 'gaslight' | 'therapy' | 'hot' | 'self-esteem' | 'nostalgia' | 'group-chat' | 'ambiguity';

export interface MonsterType {
    readonly id: TypeId;
    readonly name: string;
}

/** The attacker is strong against the defender. */
export interface ChartEntry {
    readonly attacker: TypeId;
    readonly defender: TypeId;
    readonly reason: string;
}

export interface Flag {
    readonly id: string;
    readonly label: string;
    readonly type: TypeId;
    /** One capital word for monster names: THE {adjective} {archetype without its leading THE}. */
    readonly adjective: string;
    readonly archetype: string;
    readonly enemyMove: string;
    readonly effect: string;
}

export interface PlayerMove {
    readonly id: string;
    readonly name: string;
    readonly type: TypeId;
    readonly power: number;
    /** Change to the visitor's text urge. Negative calms it. */
    readonly urge: number;
    /** Extra text urge the move adds back, on top of `urge`. */
    readonly selfDamage?: number;
    readonly disabled?: true;
    readonly log: string;
}

export interface EnemyMove {
    readonly id: string;
    readonly name: string;
    readonly type: TypeId;
    /** The base text urge the move adds: each use adds a seeded 20 to 40 percent of it. */
    readonly urge: number;
    readonly heal?: number;
    /** Contains `{monster}`. */
    readonly log: string;
}

export interface Quote {
    readonly text: string;
    readonly attribution: string;
}

export interface Copy {
    readonly premise: readonly string[];
    readonly reveal: readonly string[];
    readonly combo: readonly string[];
    readonly currencies: readonly string[];
    readonly achievements: readonly string[];
    readonly levelUp: readonly string[];
    readonly slot: readonly string[];
    readonly ticker: readonly string[];
    readonly notifications: readonly string[];
    readonly ads: readonly string[];
    readonly cookieBoss: {
        readonly entrance: readonly string[];
        readonly toggles: readonly string[];
        readonly attacks: readonly string[];
        readonly reject: readonly string[];
        readonly defeat: readonly string[];
    };
    /** Shown in order. */
    readonly twist: readonly string[];
    /** Opponent names for the self rounds, from the roughest to the best. */
    readonly selfNames: readonly string[];
    /** Said when a won fight halves the urge: the ex fight's first, then one per self round. */
    readonly relief: readonly string[];
    /** The last line is for the last flag. */
    readonly shed: readonly string[];
    readonly countdown: {
        readonly prompt: readonly string[];
        readonly reset: readonly string[];
    };
    /** The first quote is the owner's. */
    readonly quotes: readonly Quote[];
    /** The first line answers the owner's quote. */
    readonly undercut: readonly string[];
    readonly lose: {
        readonly draft: readonly string[];
        readonly reveal: readonly string[];
    };
    readonly share: {
        /** Lines with `{time}` are for a win shared with the fight's length, lines without it for one shared without. */
        readonly win: readonly string[];
        readonly lose: readonly string[];
    };
    readonly live: {
        readonly awake: readonly string[];
        readonly quiet: readonly string[];
        readonly uup: readonly string[];
        /** The boss fight's label on a quiet night, replaying the night before. */
        readonly echoes: readonly string[];
        /** Outside the visitor's 2am: where the boss is, and how long until it is the visitor's turn. */
        readonly elsewhere: readonly string[];
    };
    readonly system: {
        readonly loading: readonly string[];
        readonly notFound: readonly string[];
        readonly rateLimit: readonly string[];
        readonly offline: readonly string[];
        readonly privacy: readonly string[];
    };
    readonly slop: {
        readonly footer: readonly string[];
        readonly lines: readonly string[];
    };
}

export const types: readonly MonsterType[] = typesJson.types as readonly MonsterType[];
export const typeChart: readonly ChartEntry[] = typesJson.chart as readonly ChartEntry[];
export const flags: readonly Flag[] = flagsJson as readonly Flag[];
export const playerMoves: readonly PlayerMove[] = movesJson.player as readonly PlayerMove[];
export const enemyMoves: readonly EnemyMove[] = movesJson.enemy as readonly EnemyMove[];
export const copy: Copy = copyJson;
