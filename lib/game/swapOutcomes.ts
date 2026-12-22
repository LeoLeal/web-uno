import { v4 as uuid } from 'uuid';
import type { Map as SharedMap } from 'yjs';
import { HISTORY_LIMIT, readOutcomes } from '@/lib/game/drawOutcomes';
import { MAX_PLAYERS } from '@/lib/game/constants';

export interface HandTransfer {
  giverId: number;
  recipientId: number;
  recipientName: string;
}

interface SwapBase {
  id: string;
  initiator: number;
}

interface SevenSwap extends SwapBase {
  kind?: never;
  target: number;
}

interface ZeroSwap extends SwapBase {
  kind: 'zero';
  transfers: HandTransfer[];
  /** Draws through this event belong to the hands before rotation. */
  lastDrawId?: string;
}

export type SwapOutcome = SevenSwap | ZeroSwap;

const validId = (id: unknown): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id >= 0;

/** A rotation is one closed cycle through every giver, including the player who played the zero. */
const readTransfers = (value: unknown, initiator: number): HandTransfer[] | undefined => {
  if (!Array.isArray(value) || value.length < 2 || value.length > MAX_PLAYERS) return;
  const transfers: HandTransfer[] = [];
  const next = new Map<number, number>();
  for (const item of value) {
    if (!item || typeof item !== 'object') return;
    const { giverId, recipientId, recipientName } = item;
    if (!validId(giverId) || !validId(recipientId) || next.has(giverId) ||
        typeof recipientName !== 'string' || !recipientName.trim()) return;
    transfers.push({ giverId, recipientId, recipientName });
    next.set(giverId, recipientId);
  }
  let seat = initiator;
  while (next.size) {
    const recipient = next.get(seat);
    if (recipient === undefined) return;
    next.delete(seat);
    seat = recipient;
  }
  if (seat === initiator) return transfers;
};

export const readSwapOutcomes = (state: SharedMap<unknown>): SwapOutcome[] => {
  const history = state.get('swapOutcomes');
  if (!Array.isArray(history)) return [];
  const outcomes: SwapOutcome[] = [];
  for (const item of history.slice(-HISTORY_LIMIT)) {
    if (!item || typeof item !== 'object') continue;
    const { id, initiator, target, kind } = item;
    if (typeof id !== 'string' || !id.trim() || !validId(initiator)) continue;
    if (kind === 'zero') {
      const transfers = readTransfers(item.transfers, initiator);
      if (!transfers) continue;
      const rotation: ZeroSwap = { id, kind, initiator, transfers };
      if (typeof item.lastDrawId === 'string' && item.lastDrawId.trim()) rotation.lastDrawId = item.lastDrawId;
      outcomes.push(rotation);
    } else if (kind === undefined && validId(target) && initiator !== target) {
      outcomes.push({ id, initiator, target });
    }
  }
  return outcomes;
};

export const recordSwapOutcome = (state: SharedMap<unknown>, initiator: number, target: number | HandTransfer[]): void => {
  const history = readSwapOutcomes(state);
  const outcome: SwapOutcome = typeof target === 'number'
    ? { id: uuid(), initiator, target }
    : { id: uuid(), initiator, kind: 'zero', transfers: target.map(({ giverId, recipientId, recipientName }) =>
        ({ giverId, recipientId, recipientName })) };
  if (outcome.kind === 'zero') {
    const lastDrawId = readOutcomes(state).at(-1)?.id;
    if (lastDrawId) outcome.lastDrawId = lastDrawId;
  }
  state.set('swapOutcomes', [...history, outcome].slice(-HISTORY_LIMIT));
};
