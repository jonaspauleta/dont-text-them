import { useSyncExternalStore } from 'react';

import type { Governor } from './governor.ts';

/** Whether the governor is shedding the ambient effects, so the ones already on screen can rest while it lasts. */
export const useShed = (governor: Governor): boolean => useSyncExternalStore(governor.subscribe, governor.shedding);
