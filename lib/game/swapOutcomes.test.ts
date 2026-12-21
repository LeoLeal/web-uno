import { expect, it } from 'vitest';
import { Doc } from 'yjs';
import { HISTORY_LIMIT } from '@/lib/game/drawOutcomes';
import { readSwapOutcomes, recordSwapOutcome } from '@/lib/game/swapOutcomes';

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
