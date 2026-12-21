import { expect, it } from 'vitest';
import * as Y from 'yjs';
import { HISTORY_LIMIT, readOutcomes, recordOutcome } from '@/lib/game/drawOutcomes';

it('accepts actual penalty counts through 32 and rejects malformed or oversized counts', () => {
  const state = new Y.Doc().getMap('gameState');
  const event = { id: 'test', recipient: 1, initiator: 2, cause: 'wild-draw4' };
  state.set('drawOutcomes', [
    ...[0, 1, 6, 32, 33, -1, 1.5, '6', Infinity, NaN, null].map(count => ({ ...event, count })),
    { ...event, cause: 'draw2', count: 16 }, { ...event, cause: 'draw', count: 6 },
    { ...event, cause: 'skip', count: 6 },
  ]);
  expect(readOutcomes(state).map(item => item.count)).toEqual([0, 1, 6, 32, 16]);
});

it('keeps only the most recent penalties', () => {
  const state = new Y.Doc().getMap('gameState');
  for (let i = 0; i <= HISTORY_LIMIT; i++) {
    recordOutcome(state, { cause: 'wild-draw4', count: 32, recipient: i, initiator: 1 });
  }
  expect(state.get('drawOutcomes')).toHaveLength(HISTORY_LIMIT);
  expect(readOutcomes(state)[0].recipient).toBe(1);
});
