import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { useGameEngine } from '@/hooks/useGameEngine';
import { useSessionResilience } from '@/hooks/useSessionResilience';
import * as deck from '@/lib/game/deck';
import { HISTORY_LIMIT, readOutcomes } from '@/lib/game/drawOutcomes';
import type { Card, PlayerAction } from '@/lib/game/cards';

let doc: Y.Doc;
vi.mock('@/components/providers/GameProvider', () => ({ useGame: () => ({ doc }) }));

const players = [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 }));
const card = (id: string, symbol: Card['symbol'] = '5'): Card => ({ id, symbol, color: 'red' });

const setup = (symbol: Card['symbol'] = 'draw2', direction = 1) => {
  const state = doc.getMap('gameState');
  const hands = doc.getMap<Card[]>('dealtHands');
  const { result } = renderHook(() => useGameEngine({
    players, myClientId: 1, startingHandSize: 1, isHost: true, scoreLimit: 100,
  }));
  state.set('turnOrder', [1, 2, 3]);
  state.set('currentTurn', 1);
  state.set('direction', direction);
  state.set('discardPile', [card('top')]);
  state.set('status', 'PLAYING');
  state.set('playerCardCounts', { 1: 2, 2: 1, 3: 1 });
  hands.set('1', [card('play', symbol), card('keep')]);
  hands.set('2', [card('two')]);
  hands.set('3', [card('three')]);
  result.current.deckRef.current = Array.from({ length: 6 }, (_, i) => card(`secret-${i}`));
  const submit = (id: number, action: PlayerAction) => {
    act(() => { doc.getMap('actions').set(String(id), action); });
  };
  const play = (id = 1) => submit(id, { type: 'PLAY_CARD', cardId: 'play', chosenColor: 'blue' });
  return { state, hands, play, submit, engine: result.current };
};

describe('host draw outcomes', () => {
  beforeEach(() => { doc = new Y.Doc(); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('resets history and reports only opening effects for rotating starters', () => {
    const { engine, state } = setup();
    vi.spyOn(deck, 'shuffle').mockImplementation(cards => cards);
    const deal = (symbol: Card['symbol']) => [card('a'), card('b'), card('c'), card('top', symbol), card('d'), card('e')];
    vi.spyOn(deck, 'createDeck').mockReturnValueOnce(deal('draw2')).mockReturnValueOnce(deal('skip')).mockReturnValueOnce(deal('5'));
    act(engine.initializeGame);
    expect(readOutcomes(state)).toEqual([{ id: expect.any(String), cause: 'draw2', count: 2, recipient: 1, initiator: null }]);
    act(engine.initializeRound);
    expect(readOutcomes(state)).toEqual([{ id: expect.any(String), cause: 'skip', count: 0, recipient: 2, initiator: null }]);
    act(engine.initializeRound);
    expect(readOutcomes(state)).toEqual([]);
  });

  it('ignores rejected actions and Reverse', () => {
    const { state, play } = setup('reverse');
    play(2);
    play();
    expect(state.get('direction')).toBe(-1);
    expect(readOutcomes(state)).toEqual([]);
  });

  it('does not treat a transferred hand as a draw', () => {
    const { state, hands, engine } = setup();
    const cards = [card('transferred')];
    renderHook(() => useSessionResilience({
      isHost: true, status: 'PAUSED_WAITING_PLAYER', lockedPlayers: players,
      activePlayers: [...players.slice(0, 2), { clientId: 4, name: 'P3' }],
      orphanHands: [{ originalClientId: 3, originalName: 'P3', cards }],
      currentTurn: 1, turnOrder: [1, 2, 3], playerCardCounts: { 1: 2, 2: 1, 3: 1 },
      deckRef: engine.deckRef,
    }));
    expect(hands.get('4')).toEqual(cards);
    expect(readOutcomes(state)).toEqual([]);
  });

  it.each([
    ['draw2', 1, 2, 2], ['wild-draw4', -1, 3, 4], ['skip', 1, 2, 0],
  ] as const)('publishes %s with the hand and turn update', (cause, direction, recipient, count) => {
    const { state, hands, play } = setup(cause, direction);
    const snapshots: unknown[] = [];
    state.observe(() => snapshots.push([readOutcomes(state), hands.get(String(recipient))?.length, state.get('currentTurn')]));
    play();
    expect(snapshots).toEqual([[
      [{ id: expect.any(String), cause, recipient, initiator: 1, count }],
      1 + count, recipient === 2 ? 3 : 2,
    ]]);
  });

  it('counts only available cards, including the reshuffled previous discard', () => {
    const { engine, state, play } = setup('wild-draw4');
    engine.deckRef.current = [card('last')];
    play();
    expect(readOutcomes(state)[0].count).toBe(2);
  });

  it('bounds the history of unique voluntary draws', () => {
    const { engine, state, submit } = setup();
    engine.deckRef.current = Array.from({ length: HISTORY_LIMIT + 1 }, (_, i) => card(`secret-${i}`));
    for (let i = 0; i <= HISTORY_LIMIT; i++) submit(i % 3 + 1, { type: 'DRAW_CARD' });
    const history = readOutcomes(state);
    expect(state.get('drawOutcomes')).toHaveLength(HISTORY_LIMIT);
    expect(new Set(history.map(o => o.id)).size).toBe(HISTORY_LIMIT);
    expect(history[0]).toEqual({ id: expect.any(String), cause: 'draw', recipient: 2, initiator: 2, count: 1 });
  });
});
