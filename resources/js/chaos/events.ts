import type { SessionEvent } from '../game/session.ts';

/** What the effects react to: what the session reported, and a flag picked in the picker. */
export type EffectEvent = SessionEvent | { readonly kind: 'pick' };

/** A hit that took health off the opponent. */
export const isHit = (event: EffectEvent): event is Extract<EffectEvent, { kind: 'damage' }> =>
    event.kind === 'damage' && event.amount > 0;
