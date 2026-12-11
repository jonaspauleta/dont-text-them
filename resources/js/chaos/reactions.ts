import { copy } from '../game/data.ts';
import type { Feel } from '../ui/MonsterStage.tsx';
import { lineInRun } from '../ui/lines.ts';
import { type EffectEvent, isHit } from './events.ts';
import type { Governor } from './governor.ts';
import type { Item } from './items.ts';
import type { Layers } from './levels.ts';
import type { Burst } from './particles.ts';
import type { Sfx } from './sound.ts';
import { ACHIEVEMENT_EVERY, achievementDue, SLOT_EVERY, slotDue, type Tally } from './tally.ts';
import { BANNER_MS, FLASH_MS, NUMBER_MS, SLOT_MS } from './timing.ts';

/** What the effects are allowed to touch. */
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
        case 'heal':
            hands.play('heal');
            return number(`+${event.amount}`, 'heal', hands, 0.35, 0.65);
        case 'urge':
            hands.play('urge');
            return number(`${event.amount > 0 ? '+' : ''}${event.amount} urge`, 'urge', hands, 0.12, 0.3);
        case 'relief':
            hands.play('relief');
            return number(`-${event.amount} urge`, 'relief', hands, 0.12, 0.3);
        default:
            return undefined;
    }
}

/** The chaos level rose to `level`: from level 2 up, a line says so, with a flash if the governor allows one. */
export function levelUp(level: number, hands: Stagehands): void {
    if (!hands.layers.achievements) return;
    hands.show(
        { kind: 'banner', tone: 'level', text: lineInRun(copy.levelUp, hands.seedKey, 'level-up', level) },
        BANNER_MS,
    );
    hands.play('level');
    if (!hands.calm && hands.governor.allowFlash()) hands.show({ kind: 'flash' }, FLASH_MS);
}

function picked({ layers, calm, stage, width, height, burst, play, vibrate }: Stagehands): void {
    if (layers.shake) stage?.punch({ knock: false, shake: true, stop: false, flash: false });
    if (layers.coins) {
        burst({ kind: 'coins', x: width / 2, y: height * 0.55, count: 4 }, calm);
        play('coin');
    }
    play('pick');
    if (!calm) vibrate(10);
}

function hit(amount: number, strength: 0.5 | 1 | 2, before: Tally, after: Tally, hands: Stagehands): void {
    const { layers, calm, governor, stage, width, height, burst, show, play, vibrate, seedKey, random } = hands;
    // One ask per hit: the sprite flashes, and a super effective hit washes the stage too, on the same grant.
    const flash = !calm && governor.allowFlash();
    stage?.punch({ knock: true, shake: layers.shake, stop: layers.hitStop, flash });
    if (flash && strength === 2) show({ kind: 'flash' }, FLASH_MS);

    if (layers.numbers) {
        const tone = strength === 2 ? 'super' : strength === 0.5 ? 'weak' : 'damage';
        number(`-${amount}${strength === 2 ? '!' : ''}`, tone, hands, 0.35, 0.65);
    }
    if (layers.coins) {
        burst({ kind: 'coins', x: width / 2, y: height * 0.45, count: 6 }, calm);
        play('coin');
    }
    play(strength === 2 ? 'crit' : 'hit');
    if (!calm) vibrate(strength === 2 ? 40 : 20);

    if (layers.slot && slotDue(before, after)) {
        const reels = Array.from({ length: 3 }, () => SLOT_SYMBOLS[Math.floor(random() * SLOT_SYMBOLS.length)]!);
        show({ kind: 'slot', reels, text: lineInRun(copy.slot, seedKey, 'slot', after.hits / SLOT_EVERY) }, SLOT_MS);
        play('slot');
    }
    if (layers.achievements && achievementDue(before, after)) {
        const text = lineInRun(copy.achievements, seedKey, 'achievement', Math.floor(after.hits / ACHIEVEMENT_EVERY));
        show({ kind: 'banner', tone: 'achievement', text }, BANNER_MS);
        play('ping');
    }
}

function missed({ layers, calm, burst, width, height, play }: Stagehands): void {
    play('miss');
    if (layers.confetti) burst({ kind: 'confetti', x: width / 2, y: height * 0.4, count: 30 }, calm);
}

/** A number popup, somewhere from `from` to `to` of the way across the stage, if the numbers layer is on. */
function number(
    text: string,
    tone: Extract<Item, { kind: 'number' }>['tone'],
    { layers, show, random }: Stagehands,
    from: number,
    to: number,
): void {
    if (layers.numbers) show({ kind: 'number', tone, text, x: (from + random() * (to - from)) * 100 }, NUMBER_MS);
}
