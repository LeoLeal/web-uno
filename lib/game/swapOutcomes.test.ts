import { expect, it } from 'vitest';
import { Doc } from 'yjs';
import { HISTORY_LIMIT, readOutcomes, recordOutcome } from '@/lib/game/drawOutcomes';
import { readSwapOutcomes, recordSwapOutcome } from '@/lib/game/swapOutcomes';

const transfers = [
  { giverId: 1, recipientId: 2, recipientName: 'Bob' },
  { giverId: 2, recipientId: 1, recipientName: 'Alice' },
];

it('bounds mixed history and publishes only the public transfer fields', () => {
  const state = new Doc().getMap('gameState');
  for (let i = 0; i < HISTORY_LIMIT; i++) recordSwapOutcome(state, 1, 2);
  const privateHands = transfers.map(t => ({ ...t, hand: ['private'] }));
  recordSwapOutcome(state, 1, privateHands);
  recordSwapOutcome(state, 1, privateHands);
  const history = readSwapOutcomes(state);
  expect(history).toHaveLength(HISTORY_LIMIT);
  expect(new Set(history.map(event => event.id)).size).toBe(HISTORY_LIMIT);
  expect(state.get('swapOutcomes')).toEqual(history);
  expect(history.slice(-3)).toEqual([
    { id: expect.any(String), initiator: 1, target: 2 },
    ...[1, 2].map(() => ({ id: expect.any(String), initiator: 1, kind: 'zero', transfers })),
  ]);
});

it('keeps the draw boundary of each rotation across later draws and swaps', () => {
  const state = new Doc().getMap('gameState');
  const draw = { cause: 'draw' as const, recipient: 1, initiator: 1, count: 1 };
  recordOutcome(state, draw);
  recordSwapOutcome(state, 1, transfers);
  recordOutcome(state, draw);
  recordSwapOutcome(state, 1, 2);
  recordSwapOutcome(state, 2, transfers);
  const [first, second] = readOutcomes(state);
  expect(readSwapOutcomes(state)).toEqual([
    { id: expect.any(String), kind: 'zero', initiator: 1, transfers, lastDrawId: first.id },
    { id: expect.any(String), initiator: 1, target: 2 },
    { id: expect.any(String), kind: 'zero', initiator: 2, transfers, lastDrawId: second.id },
  ]);
});

it('rejects incomplete, disconnected and malformed rotations', () => {
  const state = new Doc().getMap('gameState');
  const [a, b] = transfers;
  const event = { id: 'rotation', kind: 'zero', initiator: 1, transfers };
  state.set('swapOutcomes', [
    { ...event, initiator: 3 }, { ...event, kind: 'other', target: 2 },
    ...[null, [], [null, a], [a, a], [a, { ...b, recipientId: 3 }],
      [a, { ...b, recipientName: ' ' }], [a, { ...b, giverId: -1 }],
      [a, b, { ...a, giverId: 3, recipientId: 4 }, { ...b, giverId: 4, recipientId: 3 }],
    ].map(transfers => ({ ...event, transfers })),
  ]);
  expect(readSwapOutcomes(state)).toEqual([]);
});

it('reads missing or malformed swap history safely and exposes only public fields', () => {
  const state = new Doc().getMap('gameState');
  const event = { id: 'swap', initiator: 1, target: 2 };
  expect(readSwapOutcomes(state)).toEqual([]);
  state.set('swapOutcomes', event);
  expect(readSwapOutcomes(state)).toEqual([]);
  state.set('swapOutcomes', [
    null, {}, { ...event, id: '' }, { ...event, initiator: 2 }, { ...event, target: 2.5 },
    { ...event, target: '2' }, { ...event, initiator: -1 }, { ...event, cards: ['secret'] },
  ]);
  expect(readSwapOutcomes(state)).toEqual([event]);
});

it('keeps the latest swaps in order with distinct IDs even for the same pair', () => {
  const state = new Doc().getMap('gameState');
  recordSwapOutcome(state, 1, 3);
  for (let i = 0; i < HISTORY_LIMIT; i++) recordSwapOutcome(state, 1, 2);
  const history = readSwapOutcomes(state);
  expect(state.get('swapOutcomes')).toEqual(history);
  expect(history).toHaveLength(HISTORY_LIMIT);
  expect(new Set(history.map(event => event.id)).size).toBe(HISTORY_LIMIT);
  for (const event of history) expect(event).toEqual({ id: expect.any(String), initiator: 1, target: 2 });
});
