import type * as Y from 'yjs';
import { type Card, hasPlayableCard, isWildCard } from '@/lib/game/cards';
import { shuffle } from '@/lib/game/deck';
import { recordOutcome } from '@/lib/game/drawOutcomes';

export const nextSeat = (order: number[], current: number, direction: number): number => {
  const index = order.indexOf(current);
  if (index === -1) return order[0];
  return order[(index + direction + order.length) % order.length];
};

/** Draw from the host deck, recycling all but the active discard if necessary. */
export const dealCards = (state: Y.Map<unknown>, deck: Card[], count: number): Card[] => {
  const dealt = deck.splice(0, count);
  if (dealt.length === count) return dealt;
  const pile = (state.get('discardPile') as Card[]) ?? [];
  if (pile.length <= 1) return dealt;
  const recycled = pile.slice(0, -1).map(card =>
    isWildCard(card) ? { id: card.id, symbol: card.symbol } : card
  );
  deck.push(...shuffle(recycled));
  state.set('discardPile', pile.slice(-1));
  return [...dealt, ...deck.splice(0, count - dealt.length)];
};

/** Run inside the triggering host transaction so peers only see the resolved turn. */
export const settlePenalty = (doc: Y.Doc, deck: Card[], recipient: number, total: number, winning = false): void => {
  const state = doc.getMap('gameState');
  const hands = doc.getMap<Card[]>('dealtHands');
  const cause = (state.get('discardPile') as Card[]).at(-1)?.symbol;
  if (cause !== 'draw2' && cause !== 'wild-draw4') return;
  const drawn = dealCards(state, deck, total);
  const key = String(recipient);
  const hand = [...(hands.get(key) ?? []), ...drawn];
  hands.set(key, hand);
  const counts = state.get('playerCardCounts') as Record<number, number>;
  state.set('playerCardCounts', { ...counts, [recipient]: hand.length });
  const initiator = (state.get('lastPlayedBy') as number | null) ?? null;
  recordOutcome(state, { cause, recipient, initiator, count: drawn.length });
  state.set('pendingDrawCount', 0);
  if (winning) return;
  state.set('currentTurn', nextSeat(state.get('turnOrder') as number[], recipient, (state.get('direction') as number) || 1));
};

/** Optional stacking always waits, so the turn itself discloses nothing about the hand. */
export const passPenalty = (doc: Y.Doc, deck: Card[], recipient: number, total: number, forcePlay: boolean): void => {
  const state = doc.getMap('gameState');
  if (forcePlay) {
    const hand = doc.getMap<Card[]>('dealtHands').get(String(recipient)) ?? [];
    const top = (state.get('discardPile') as Card[]).at(-1) ?? null;
    if (!hasPlayableCard(hand, top, total)) {
      settlePenalty(doc, deck, recipient, total);
      return;
    }
  }
  state.set('pendingDrawCount', total);
  state.set('currentTurn', recipient);
};
