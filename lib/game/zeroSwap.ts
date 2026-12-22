import type { Card } from '@/lib/game/cards';
import { MAX_PLAYERS } from '@/lib/game/constants';
import { nextSeat } from '@/lib/game/penalties';
import type { HandTransfer } from '@/lib/game/swapOutcomes';

interface RotationOptions {
  turnOrder: number[];
  direction: number;
  players: { clientId: number; name: string }[];
  actor: number;
  remaining: Card[];
  getHand: (id: number) => unknown;
  isConnected: (id: number) => boolean;
}

interface Rotation {
  hands: Map<number, Card[]>;
  transfers: HandTransfer[];
}

/** Snapshot every source before the host writes any destination. Only transfers are public. */
export const prepareRotation = ({
  turnOrder, direction, players, actor, remaining, getHand, isConnected,
}: RotationOptions): Rotation | undefined => {
  if (turnOrder.length < 2 || turnOrder.length > MAX_PLAYERS || !turnOrder.includes(actor) ||
      players.length !== turnOrder.length || Math.abs(direction) !== 1) return;

  const names = new Map(players.map(player => [player.clientId, player.name]));
  const hands = new Map<number, Card[]>();
  const transfers: HandTransfer[] = [];
  for (const giverId of turnOrder) {
    if (!Number.isSafeInteger(giverId) || giverId < 0 || !isConnected(giverId)) return;
    const recipientId = nextSeat(turnOrder, giverId, direction);
    const recipientName = names.get(recipientId);
    const hand = giverId === actor ? remaining : getHand(giverId);
    if (hands.has(recipientId) || typeof recipientName !== 'string' || !recipientName.trim() ||
        !Array.isArray(hand) || !hand.length) return;
    hands.set(recipientId, hand);
    transfers.push({ giverId, recipientId, recipientName });
  }
  return { hands, transfers };
};
