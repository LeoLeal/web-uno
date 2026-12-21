import { v4 as uuid } from 'uuid';
import type { Map as SharedMap } from 'yjs';

export interface DrawOutcome {
  id: string;
  cause: 'draw' | 'draw2' | 'wild-draw4' | 'skip';
  recipient: number;
  initiator: number | null;
  count: number;
}

// Keep consecutive actions distinguishable even when peers receive a batch.
export const HISTORY_LIMIT = 16;
const MAX_PENALTY = 8 * 2 + 4 * 4;

export const readOutcomes = (state: SharedMap<unknown>): DrawOutcome[] => {
  const history = state.get('drawOutcomes');
  if (!Array.isArray(history)) return [];
  return history.slice(-HISTORY_LIMIT).filter((item): item is DrawOutcome =>
    typeof item?.id === 'string' && Number.isInteger(item.recipient) &&
    (item.initiator === null || Number.isInteger(item.initiator)) &&
    ['draw', 'draw2', 'wild-draw4', 'skip'].includes(item.cause) &&
    Number.isInteger(item.count) && item.count >= 0 &&
    item.count <= (item.cause === 'draw2' || item.cause === 'wild-draw4' ? MAX_PENALTY : 4)
  );
};

export const recordOutcome = (state: SharedMap<unknown>, outcome: Omit<DrawOutcome, 'id'>): void => {
  const history = readOutcomes(state);
  state.set('drawOutcomes', [...history, { ...outcome, id: uuid() }].slice(-HISTORY_LIMIT));
};
