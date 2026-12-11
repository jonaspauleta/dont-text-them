import { copy } from '../game/data.ts';
import type { Feel } from '../ui/pose.ts';
import { lineInRun } from '../ui/lines.ts';
import { type EffectEvent, isHit } from './events.ts';
import type { Governor } from './governor.ts';
import type { Item } from './items.ts';
import type { Layers } from './levels.ts';
import type { Burst } from './particles.ts';
import type { Sfx } from './sound.ts';
import { ACHIEVEMENT_EVERY, achievementDue, SLOT_EVERY, slotDue, type Tally } from './tally.ts';
import { BANNER_MS, FLASH_MS, NUMBER_MS, SLOT_MS } from './timing.ts';

/**
 * What the effects are allowed to touch. Every effect starts with a yes from `governor`, and `play` is the governor's
 * answer for sound too.
 */
export interface Stagehands {
    readonly layers: Layers;
    readonly calm: boolean;
    /** Picks the lines, so the same monster always gets the same ones. */
    readonly seedKey: string;
    readonly governor: Governor;
    readonly random: () => number;
    /** The monster, which can be hit; null while it is not on the stage. */
    readonly stage: { punch: (feel: Feel) => void } | null;
    readonly width: number;
    readonly height: number;
    readonly burst: (burst: Burst, calm: boolean) => void;
    readonly show: (item: Item, ms: number) => void;
    readonly play: (sfx: Sfx) => void;
    readonly vibrate: (ms: number) => void;
}

/**
 * Where a number may appear: `across`, from one share of the stage's width to another, and `down`, the share of its
 * height where a narrow stage puts it. One move's damage, urge and relief each have a lane of their own, a fifth of the
 * stage apart, so none of them lands on another. Below `NARROW_BELOW` pixels the side lanes would push "-12 urge" past
 * the edge, so all three are centred and stacked instead.
 */
const LANE = {
    damage: { across: [0.45, 0.55], down: 0.42 },
    urge: { across: [0.16, 0.2], down: 0.28 },
    relief: { across: [0.8, 0.84], down: 0.56 },
} as const;

type Lane = (typeof LANE)[keyof typeof LANE];

const NARROW_BELOW = 320;

/** What the reels of the slot show. */
export const SLOT_SYMBOLS = ['7', '$', '?', '#', '*'];

/**
 * What a session event does on the stage. Everything here only shows and sounds: nothing reads or changes the game's
 * state. `before` and `after` are the tally on either side of the event.
 */
export function react(event: EffectEvent, before: Tally, after: Tally, hands: Stagehands): void {
    switch (event.kind) {
        case 'pick':
            return picked(hands);
        case 'damage':
            return isHit(event) ? hit(event.amount, event.effectiveness, before, after, hands) : undefined;
        case 'miss':
            return missed(hands);
        case 'reject':
            return rejected(hands);
        case 'heal':
            hands.play('heal');
            return number(`+${event.amount}`, 'heal', hands, LANE.damage);
        case 'urge':
            hands.play('urge');
            return number(`${event.amount > 0 ? '+' : ''}${event.amount} urge`, 'urge', hands, LANE.urge);
        case 'relief':
            hands.play('relief');
            return number(`-${event.amount} urge`, 'relief', hands, LANE.relief);
        default:
            return undefined;
    }
}

/** The chaos level rose to `level`: from level 2 up, a line says so, with a flash if the governor allows one. */
export function levelUp(level: number, hands: Stagehands): void {
    const { layers, calm, governor, show, play } = hands;
    if (!layers.achievements) return;
    if (governor.allow('banner')) {
        show(
            { kind: 'banner', tone: 'level', text: lineInRun(copy.levelUp, hands.seedKey, 'level-up', level) },
            BANNER_MS,
        );
    }
    play('level');
    if (!calm && governor.allow('flash')) show({ kind: 'flash' }, FLASH_MS);
}

function picked({ layers, calm, governor, stage, width, height, burst, play, vibrate }: Stagehands): void {
    if (layers.shake && governor.allow('shake')) {
        stage?.punch({ knock: false, shake: true, stop: false, flash: 'none' });
    }
    if (layers.coins) {
        burst({ kind: 'coins', x: width / 2, y: height * 0.55, count: 4 }, calm);
        play('coin');
    }
    play('pick');
    if (!calm) vibrate(10);
}

function hit(amount: number, strength: 0.5 | 1 | 2, before: Tally, after: Tally, hands: Stagehands): void {
    const { layers, calm, governor, stage, width, height, burst, show, play, vibrate, seedKey, random } = hands;
    // One ask for a flash, and the stage shows it as one: the sprite's, or the whole stage's for a super effective hit.
    const flash = !calm && governor.allow('flash');
    stage?.punch({ ...jolt(hands), flash: flash ? (strength === 2 ? 'stage' : 'sprite') : 'none' });

    if (layers.numbers) {
        const tone = strength === 2 ? 'super' : strength === 0.5 ? 'weak' : 'damage';
        number(`-${amount}${strength === 2 ? '!' : ''}`, tone, hands, LANE.damage);
    }
    if (layers.coins) {
        burst({ kind: 'coins', x: width / 2, y: height * 0.45, count: 6 }, calm);
        play('coin');
    }
    play(strength === 2 ? 'crit' : 'hit');
    if (!calm) vibrate(strength === 2 ? 40 : 20);

    if (layers.slot && slotDue(before, after) && governor.allow('slot')) {
        const reels = Array.from({ length: 3 }, () => SLOT_SYMBOLS[Math.floor(random() * SLOT_SYMBOLS.length)]!);
        show({ kind: 'slot', reels, text: lineInRun(copy.slot, seedKey, 'slot', after.hits / SLOT_EVERY) }, SLOT_MS);
        play('slot');
    }
    if (layers.achievements && achievementDue(before, after) && governor.allow('banner')) {
        const text = lineInRun(copy.achievements, seedKey, 'achievement', Math.floor(after.hits / ACHIEVEMENT_EVERY));
        show({ kind: 'banner', tone: 'achievement', text }, BANNER_MS);
        play('ping');
    }
}

function missed({ layers, calm, burst, width, height, play }: Stagehands): void {
    play('miss');
    if (layers.confetti) burst({ kind: 'confetti', x: width / 2, y: height * 0.4, count: 30 }, calm);
}

/** What a blow moves, shakes and stops: the layers that are on, if the governor lets motion through. */
function jolt({ layers, governor }: Stagehands): Pick<Feel, 'knock' | 'shake' | 'stop'> {
    const moving = governor.allow('shake');

    return { knock: moving, shake: moving && layers.shake, stop: moving && layers.hitStop };
}

/** A tap on the cookie banner's REJECT ALL: the banner loses one of its seven, and the screen says so. */
function rejected(hands: Stagehands): void {
    const { layers, calm, stage, width, height, burst, play, vibrate } = hands;
    stage?.punch({ ...jolt(hands), knock: false, flash: 'none' });
    number('-1', 'damage', hands, LANE.damage);
    if (layers.coins) {
        burst({ kind: 'coins', x: width / 2, y: height * 0.45, count: 3 }, calm);
        play('coin');
    }
    play('hit');
    if (!calm) vibrate(20);
}

/** A number popup, somewhere in `lane`, if the numbers layer is on. */
function number(
    text: string,
    tone: Extract<Item, { kind: 'number' }>['tone'],
    { layers, governor, show, random, width }: Stagehands,
    lane: Lane,
): void {
    if (!layers.numbers || !governor.allow('number')) return;
    const narrow = width < NARROW_BELOW;
    const [from, to] = narrow ? LANE.damage.across : lane.across;
    const y = (narrow ? lane.down : LANE.damage.down) * 100;
    show({ kind: 'number', tone, text, x: (from + random() * (to - from)) * 100, y }, NUMBER_MS);
}
