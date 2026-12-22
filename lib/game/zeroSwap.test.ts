import { expect, it } from 'vitest';
import type { Card } from '@/lib/game/cards';
import { prepareRotation } from '@/lib/game/zeroSwap';

it.each([
  { direction: 1, sizes: [1, 2, 3], recipients: [7, 3, 5] },
  { direction: -1, sizes: [2, 2, 2], recipients: [3, 5, 7] },
  { direction: 1, sizes: [1, 3], recipients: [7, 5] },
  { direction: -1, sizes: [1, 1], recipients: [7, 5] },
])('rotates $sizes in direction $direction', ({ direction, sizes, recipients }) => {
  const turnOrder = [5, 7, 3].slice(0, sizes.length);
  const players = turnOrder.map(clientId => ({ clientId, name: `P${clientId}` }));
  const sources = sizes.map((size, i) => Array.from({ length: size }, (_, j): Card =>
    ({ id: `${i}-${j}`, color: 'red', symbol: '2' })));
  const result = prepareRotation({
    turnOrder, direction, players, actor: 5, remaining: sources[0], isConnected: () => true,
    getHand: id => id === 5 ? [{ id: 'discard' }, ...sources[0]] : sources[turnOrder.indexOf(id)],
  })!;
  expect(result.transfers).toEqual(recipients.map((recipientId, i) => ({
    giverId: turnOrder[i], recipientId, recipientName: `P${recipientId}`,
  })));
  recipients.forEach((id, index) => expect(result.hands.get(id)).toEqual(sources[index]));
  const ids = (hands: Card[][]) => hands.flat().map(card => card.id).sort();
  expect(ids(Array.from(result.hands.values()))).toEqual(ids(sources));
});
