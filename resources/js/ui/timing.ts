// How long each screen waits, in milliseconds. The reducer decides what happens; these decide when the screen asks.

/** Without input in the picker, the page picks the rest of the flags. */
export const IDLE_PICK_MS = 6000;
/** A hit stop holds the picture for this long on impact. The spec allows 20 to 50 ms. */
export const HIT_STOP_MS = 40;
/** A shake is this many steps of this long, each to the other side. The spec keeps a shake under 150 ms. */
export const SHAKE_STEP_MS = 30;
export const SHAKE_STEPS = 4;
/** The third part is left on the stage this long before the stage goes dark for the reveal. */
export const LAST_SNAP_MS = 300;
/** The monster stands alone before its name card appears. */
export const REVEAL_HOLD_MS = 700;
/** The name card stays this long after the hold, unless the visitor starts the fight sooner. */
export const REVEAL_CARD_MS = 3800;
/** The opponent's answer comes this long after the visitor's move. */
export const ENEMY_PAUSE_MS = 600;
/** Time between two countdown ticks. */
export const TICK_MS = 100;
/** The undercut line comes in this long after the quote. */
export const UNDERCUT_DELAY_MS = 2000;
export const QUOTE_MS = 6000;
/** The fake send never takes longer than 3 seconds. */
export const FAKE_SEND_MS = 2500;
export const LOSE_REVEAL_MS = 4500;
/** Time between two lines of the twist. */
export const TWIST_LINE_MS = 1300;
