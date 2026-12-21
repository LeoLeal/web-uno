import { v4 as uuid } from 'uuid';
import type { Map as SharedMap } from 'yjs';
import { HISTORY_LIMIT } from '@/lib/game/drawOutcomes';

export interface SwapOutcome {
  id: string;
  initiator: number;
  target: number;
}

export const readSwapOutcomes = (state: SharedMap<unknown>): SwapOutcome[] => {
  const history = state.get('swapOutcomes');
  if (!Array.isArray(history)) return [];
  const outcomes: SwapOutcome[] = [];
  for (const item of history.slice(-HISTORY_LIMIT)) {
    if (!item || typeof item !== 'object') continue;
    const { id, initiator, target } = item;
    if (typeof id !== 'string' || !id.trim() || !Number.isSafeInteger(initiator) ||
        !Number.isSafeInteger(target) || initiator < 0 || target < 0 || initiator === target) continue;
    outcomes.push({ id, initiator, target });
  }
  return outcomes;
};

export const recordSwapOutcome = (state: SharedMap<unknown>, initiator: number, target: number): void => {
  const history = readSwapOutcomes(state);
  state.set('swapOutcomes', [...history, { id: uuid(), initiator, target }].slice(-HISTORY_LIMIT));
};
