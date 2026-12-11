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
/** The screen is black and silent this long after the countdown, before the quote. */
export const QUOTE_BEAT_MS = 1000;
/** The undercut line comes in this long after the quote. */
export const UNDERCUT_DELAY_MS = 2000;
/** The quote screen stays this long, the black beat included, and then the result comes. */
export const QUOTE_MS = 7000;
/** The fake send never takes longer than 3 seconds. */
export const FAKE_SEND_MS = 2500;
export const LOSE_REVEAL_MS = 4500;
/** The banner's defeat line is read this long alone; the true line follows it, and the ex answers after as long again. */
export const DEFEAT_BEAT_MS = 1500;
/** The ex takes this long to fall when the twist begins. */
export const TWIST_FALL_MS = 900;
/** Then the stage is silent for this long, before the first line. */
export const TWIST_SILENCE_MS = 1200;
/** Time between two lines of the twist. */
export const TWIST_LINE_MS = 1300;
/** The visitor's own monster takes this long to walk in, from the first line. */
export const TWIST_WALK_MS = 1500;
/** A friend's link greets the visitor this long before the reveal. */
export const FRIEND_GREETING_MS = 2500;
