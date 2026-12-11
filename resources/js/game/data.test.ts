import { describe, expect, it } from 'vite-plus/test';

// The game's bundle leaves the slop lines out of copy.json, so the rules read the file itself to cover them too.
import copy from '../../data/copy.json' with { type: 'json' };
import bank from '../../../content/jokes.json' with { type: 'json' };
import ledger from '../../../slop/ledger.json' with { type: 'json' };
import { enemyMoves, flags, playerMoves, typeChart, types } from './data.ts';

const PREMISE = 'Your ex is a pixel monster. Beat it before you text it.';

const REQUIRED_PAIRS = [
    ['gaslight', 'self-esteem'],
    ['therapy', 'gaslight'],
    ['hot', 'therapy'],
    ['self-esteem', 'hot'],
    ['nostalgia', 'self-esteem'],
    ['group-chat', 'nostalgia'],
    ['ambiguity', 'group-chat'],
] as const;

const MINIMUM_LINES: Record<string, number> = {
    premise: 1,
    reveal: 6,
    combo: 10,
    currencies: 4,
    achievements: 12,
    levelUp: 6,
    slot: 8,
    ticker: 12,
    notifications: 10,
    ads: 6,
    'cookieBoss.entrance': 3,
    'cookieBoss.toggles': 12,
    'cookieBoss.attacks': 6,
    'cookieBoss.reject': 4,
    'cookieBoss.defeat': 3,
    twist: 4,
    selfNames: 3,
    shed: 6,
    'countdown.prompt': 3,
    'countdown.reset': 8,
    quotes: 8,
    undercut: 6,
    relief: 2,
    'lose.draft': 3,
    'lose.reveal': 4,
    'share.win': 8,
    'share.lose': 6,
    'live.awake': 6,
    'live.quiet': 6,
    'live.uup': 8,
    'live.echoes': 1,
    'live.elsewhere': 1,
    'system.loading': 6,
    'system.notFound': 3,
    'system.rateLimit': 3,
    'system.offline': 3,
    'system.privacy': 2,
    'slop.footer': 4,
    'slop.lines': 16,
};

const SLOP_PLACEHOLDERS = ['agents', 'tokens', 'human_messages', 'commits', 'tests'];

// Placeholders each slot may use. A slot not listed here may use none.
const ALLOWED_PLACEHOLDERS: Record<string, readonly string[]> = {
    reveal: ['monster'],
    'share.win': ['monster', 'time'],
    'share.lose': ['monster'],
    'live.awake': ['count'],
    'live.echoes': ['awake', 'echoes'],
    'live.elsewhere': ['band', 'wait'],
    'slop.footer': SLOP_PLACEHOLDERS,
    'slop.lines': SLOP_PLACEHOLDERS,
};

const BANNED_WORDS = ['he', 'she', 'him', 'her', 'his', 'hers', 'boyfriend', 'girlfriend'];
const BANNED_TERMS = ['pokemon', 'pikachu', 'pokeball', 'digimon', 'nintendo'];
// Phrases the type-effectiveness genre made famous. The originality rules rule them out.
const BORROWED_PHRASES = ['super effective', 'not very effective'];

type Nested = { [key: string]: Nested | unknown[] };

function slotLines(path: string): string[] {
    const slot = path
        .split('.')
        .reduce<Nested | unknown[]>((node, key) => (node as Nested)[key]!, copy as unknown as Nested);
    return (slot as unknown[]).map((line) =>
        typeof line === 'string' ? line : Object.values(line as Record<string, string>).join(' '),
    );
}

function everyString(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(everyString);
    if (value && typeof value === 'object') return Object.values(value).flatMap(everyString);
    return [];
}

const placeholdersIn = (line: string) => [...line.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]!);

describe('types', () => {
    const ids = types.map((type) => type.id);

    it('has the seven type ids, each with a display name', () => {
        expect(ids).toEqual(['gaslight', 'therapy', 'hot', 'self-esteem', 'nostalgia', 'group-chat', 'ambiguity']);
        for (const type of types) expect(type.name.trim()).not.toBe('');
        expect(new Set(types.map((type) => type.name)).size).toBe(types.length);
    });

    it('holds the seven pairs the spec names', () => {
        for (const [attacker, defender] of REQUIRED_PAIRS) {
            expect(typeChart.some((pair) => pair.attacker === attacker && pair.defender === defender)).toBe(true);
        }
    });

    it('only lists real types, each ordered pair once, never a type against itself', () => {
        for (const pair of typeChart) {
            expect(ids).toContain(pair.attacker);
            expect(ids).toContain(pair.defender);
            expect(pair.attacker).not.toBe(pair.defender);
        }
        const keys = typeChart.map((pair) => `${pair.attacker}>${pair.defender}`);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('never lets two types beat each other', () => {
        for (const pair of typeChart) {
            expect(
                typeChart.some((other) => other.attacker === pair.defender && other.defender === pair.attacker),
            ).toBe(false);
        }
    });

    it('gives every type a strength and a weakness', () => {
        for (const id of ids) {
            expect(typeChart.some((pair) => pair.attacker === id)).toBe(true);
            expect(typeChart.some((pair) => pair.defender === id)).toBe(true);
        }
    });

    it('gives every pair a one-line reason', () => {
        for (const pair of typeChart) {
            expect(pair.reason.trim()).not.toBe('');
            expect(pair.reason).not.toContain('\n');
            expect(pair.reason.length).toBeLessThanOrEqual(120);
        }
    });
});

describe('flags', () => {
    const typeIds = types.map((type) => type.id);
    const enemyById = new Map(enemyMoves.map((move) => [move.id, move]));

    it('has exactly 24 flags with unique kebab-case ids that fit in an address', () => {
        expect(flags).toHaveLength(24);
        expect(new Set(flags.map((flag) => flag.id)).size).toBe(24);
        for (const flag of flags) {
            expect(flag.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
            expect(flag.id.length).toBeLessThanOrEqual(24);
        }
    });

    it('keeps labels short and unique', () => {
        expect(new Set(flags.map((flag) => flag.label)).size).toBe(24);
        for (const flag of flags) {
            expect(flag.label.length).toBeGreaterThan(0);
            expect(flag.label.length).toBeLessThanOrEqual(40);
        }
    });

    it('uses every type at least twice and no unknown type', () => {
        for (const flag of flags) expect(typeIds).toContain(flag.type);
        for (const id of typeIds) {
            expect(flags.filter((flag) => flag.type === id).length).toBeGreaterThanOrEqual(2);
        }
    });

    it('gives each flag a one-word capital adjective and a capital archetype, none repeated', () => {
        for (const flag of flags) {
            expect(flag.adjective).toMatch(/^[A-Z]+$/);
            expect(flag.archetype).toMatch(/^THE [A-Z]+(?:[- ][A-Z]+)*$/);
        }
        expect(new Set(flags.map((flag) => flag.adjective)).size).toBe(24);
        expect(new Set(flags.map((flag) => flag.archetype)).size).toBe(24);
    });

    it('builds a monster name that fits a name card from any adjective and archetype', () => {
        const adjective = Math.max(...flags.map((flag) => flag.adjective.length));
        const archetype = Math.max(...flags.map((flag) => flag.archetype.length));
        expect(archetype + 1 + adjective).toBeLessThanOrEqual(40);
    });

    it('points each flag at its own enemy move, of the same type', () => {
        for (const flag of flags) {
            expect(enemyById.get(flag.enemyMove)?.type).toBe(flag.type);
        }
        expect(new Set(flags.map((flag) => flag.enemyMove)).size).toBe(24);
    });
});

describe('player moves', () => {
    const typeIds = types.map((type) => type.id);
    const playable = playerMoves.filter((move) => !move.disabled);

    it('has at least 12 moves with unique ids and capital names', () => {
        expect(playerMoves.length).toBeGreaterThanOrEqual(12);
        expect(new Set(playerMoves.map((move) => move.id)).size).toBe(playerMoves.length);
        for (const move of playerMoves) expect(move.name).toBe(move.name.toUpperCase());
    });

    it('keeps every number in range', () => {
        for (const move of playerMoves) {
            expect(typeIds).toContain(move.type);
            expect(Number.isInteger(move.power)).toBe(true);
            expect(move.power).toBeGreaterThanOrEqual(0);
            expect(move.power).toBeLessThanOrEqual(40);
            expect(Number.isInteger(move.urge)).toBe(true);
            expect(move.urge).toBeGreaterThanOrEqual(-20);
            expect(move.urge).toBeLessThanOrEqual(20);
            if (move.selfDamage !== undefined) {
                expect(Number.isInteger(move.selfDamage)).toBe(true);
                expect(move.selfDamage).toBeGreaterThan(0);
            }
        }
    });

    it('writes each battle line within 110 characters, naming the move it describes', () => {
        for (const move of playerMoves) {
            expect(move.log.trim(), move.id).not.toBe('');
            expect(move.log.length).toBeLessThanOrEqual(110);
            expect(placeholdersIn(move.log), move.id).toEqual([]);
            if (!move.disabled) expect(move.log).toContain(move.name);
        }
    });

    it('includes SLEEP and K. from the joke bank', () => {
        expect(playerMoves.map((move) => move.name)).toEqual(expect.arrayContaining(['SLEEP', 'K.']));
    });

    it('has BLOCK as the only disabled move', () => {
        expect(playerMoves.filter((move) => move.disabled).map((move) => move.name)).toEqual(['BLOCK']);
    });

    it('gives BLOCK its own line and no effect', () => {
        const block = playerMoves.find((move) => move.name === 'BLOCK');
        expect(block?.log).toBe("You're not ready.");
        expect(block?.power).toBe(0);
        expect(block?.urge).toBe(0);
    });

    it('covers every type, so a strong move always exists', () => {
        for (const id of typeIds) expect(playable.some((move) => move.type === id)).toBe(true);
    });

    it('has several weak or backfiring moves', () => {
        const weak = playable.filter((move) => move.power <= 10 || move.selfDamage !== undefined);
        expect(weak.length).toBeGreaterThanOrEqual(4);
        expect(playable.filter((move) => move.selfDamage !== undefined).length).toBeGreaterThanOrEqual(2);
    });
});

describe('enemy moves', () => {
    const typeIds = types.map((type) => type.id);

    it('has at least 24 moves with unique ids and capital names', () => {
        expect(enemyMoves.length).toBeGreaterThanOrEqual(24);
        expect(new Set(enemyMoves.map((move) => move.id)).size).toBe(enemyMoves.length);
        for (const move of enemyMoves) expect(move.name).toBe(move.name.toUpperCase());
    });

    it('raises the urge by 5 to 25 and heals only by a positive whole number', () => {
        for (const move of enemyMoves) {
            expect(typeIds).toContain(move.type);
            expect(Number.isInteger(move.urge)).toBe(true);
            expect(move.urge).toBeGreaterThanOrEqual(5);
            expect(move.urge).toBeLessThanOrEqual(25);
            if (move.heal !== undefined) {
                expect(Number.isInteger(move.heal)).toBe(true);
                expect(move.heal).toBeGreaterThan(0);
            }
        }
    });

    it('names the monster and the move in each battle line', () => {
        for (const move of enemyMoves) {
            expect(move.log).toContain('{monster}');
            expect(move.log).toContain(move.name);
            expect(
                placeholdersIn(move.log).filter((name) => name !== 'monster'),
                move.id,
            ).toEqual([]);
            expect(move.log.replace(/\{monster\}/g, ''), move.id).not.toMatch(/[{}]/);
            expect(move.log.length).toBeLessThanOrEqual(140);
        }
    });

    it('has a move for every flag and no move without a flag', () => {
        const used = new Set(flags.map((flag) => flag.enemyMove));
        expect(enemyMoves.every((move) => used.has(move.id))).toBe(true);
    });
});

describe('copy', () => {
    it('has at least the planned number of lines in every slot', () => {
        for (const [path, minimum] of Object.entries(MINIMUM_LINES)) {
            expect(slotLines(path).length, path).toBeGreaterThanOrEqual(minimum);
        }
    });

    it('uses no self name the joke bank scored below the bar', () => {
        const lines = bank.categories.flatMap((category) => category.lines);
        for (const name of copy.selfNames) {
            for (const line of lines.filter((candidate) => candidate.text === name)) {
                expect(line.laugh, name).toBeGreaterThanOrEqual(4);
                expect(line.flag, name).toBe('');
            }
        }
    });

    it('quotes only what the owner really typed when a slop line says a human said it', () => {
        const typed = ledger.human_messages.messages;
        const quoted = copy.slop.lines.flatMap((line) =>
            [...line.matchAll(/a human said "([^"]+)"/g)].map((m) => m[1]!),
        );
        expect(quoted.length).toBeGreaterThan(0);
        for (const words of quoted)
            expect(
                typed.some((message) => message.includes(words)),
                words,
            ).toBe(true);
    });

    it('keeps the premise line exact', () => {
        expect(copy.premise).toEqual([PREMISE]);
    });

    // The owner's quote names a real person, which the content rules otherwise forbid. The spec
    // (section 16) signs it "Marcus Aurelius, probably", so it is the one exception.
    it("opens the quotes with the owner's and the undercut with its answer", () => {
        expect(copy.quotes[0]).toEqual({
            text: 'You will lose friends, you will lose lovers, you will lose comfort, but if in losing them you find yourself, you have gained more than kings.',
            attribution: "Marcus Aurelius, probably. Unverified, like your ex's apology.",
        });
        expect(copy.undercut[0]).toBe('+0 XP. Wisdom is not a currency here.');
        for (const quote of copy.quotes) expect(quote.attribution.trim()).not.toBe('');
    });

    it('has no empty line and no repeated line within a slot', () => {
        for (const path of Object.keys(MINIMUM_LINES)) {
            const lines = slotLines(path);
            for (const line of lines) expect(line.trim(), path).not.toBe('');
            expect(new Set(lines).size, path).toBe(lines.length);
        }
    });

    it('uses only the placeholders each slot allows', () => {
        for (const path of Object.keys(MINIMUM_LINES)) {
            const allowed = ALLOWED_PLACEHOLDERS[path] ?? [];
            for (const line of slotLines(path)) {
                for (const name of placeholdersIn(line)) expect(allowed, `${path}: ${line}`).toContain(name);
                expect(line.replace(/\{[^{}]*\}/g, ''), `${path}: ${line}`).not.toMatch(/[{}]/);
            }
        }
    });

    it('fills the placeholders a slot promises', () => {
        for (const line of copy.share.win) expect(line).toContain('{monster}');
        const timed = copy.share.win.filter((line) => line.includes('{time}'));
        expect(timed.length).toBeGreaterThanOrEqual(8);
        expect(copy.share.win.length - timed.length).toBeGreaterThanOrEqual(3);
        for (const line of copy.live.awake) expect(line).toContain('{count}');
        for (const line of copy.live.echoes) expect(placeholdersIn(line).sort()).toEqual(['awake', 'echoes']);
        for (const line of copy.live.elsewhere) expect(placeholdersIn(line).sort()).toEqual(['band', 'wait']);
    });

    it('says plainly in every losing reveal that nothing was sent', () => {
        for (const line of copy.lose.reveal) expect(line).toMatch(/\bnothing was sent\b/i);
        expect(copy.lose.reveal.some((line) => /cannot send messages/i.test(line))).toBe(true);
    });
});

describe('banned terms', () => {
    const everything = everyString({ types, typeChart, flags, playerMoves, enemyMoves, copy });

    it('has no gendered pronoun or partner word as a whole word', () => {
        const pattern = new RegExp(`\\b(?:${BANNED_WORDS.join('|')})\\b`, 'i');
        expect(everything.filter((text) => pattern.test(text))).toEqual([]);
    });

    it('has no franchise term', () => {
        const pattern = new RegExp(BANNED_TERMS.join('|'), 'i');
        expect(everything.filter((text) => pattern.test(text))).toEqual([]);
    });

    it('borrows no catchphrase from the genre', () => {
        const pattern = new RegExp(BORROWED_PHRASES.join('|'), 'i');
        expect(everything.filter((text) => pattern.test(text))).toEqual([]);
    });
});
