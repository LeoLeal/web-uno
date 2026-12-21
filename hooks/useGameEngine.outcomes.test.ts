import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { useGameEngine } from '@/hooks/useGameEngine';
import { useGamePlay } from '@/hooks/useGamePlay';
import { useSessionResilience } from '@/hooks/useSessionResilience';
import * as deck from '@/lib/game/deck';
import { HISTORY_LIMIT, readOutcomes } from '@/lib/game/drawOutcomes';
import type { Card, PlayerAction } from '@/lib/game/cards';

let doc: Y.Doc;
vi.mock('@/components/providers/GameProvider', () => ({ useGame: () => ({ doc }) }));

const players = [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 }));
const card = (id: string, symbol: Card['symbol'] = '5'): Card => ({ id, symbol, color: 'red' });

interface Rules {
  drawStacking?: boolean;
  forcePlay?: boolean;
  scoreLimit?: number | null;
}

const setup = (symbol: Card['symbol'] = 'draw2', direction = 1, rules: Rules = {}) => {
  const state = doc.getMap('gameState');
  const hands = doc.getMap<Card[]>('dealtHands');
  const { result } = renderHook(() => useGameEngine({
    players, myClientId: 1, startingHandSize: 1, isHost: true, scoreLimit: 100, ...rules,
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

  const pausedGame = (size = 3, forcePlay = true) => {
    const rules = { drawStacking: true, forcePlay };
    const game = setup('draw2', 1, rules);
    const { state, hands, play, engine } = game;
    const lockedPlayers = [...players, { clientId: 4, name: 'P4', isHost: false }].slice(0, size);
    if (size === 4) hands.set('4', [card('fourth')]);
    const turnOrder = lockedPlayers.map(p => p.clientId);
    state.set('turnOrder', turnOrder);
    state.set('lockedPlayers', lockedPlayers);
    const cards = [card('reply', 'draw2'), card('extra')];
    hands.set('2', cards);
    play();
    state.set('statusBeforePause', 'PLAYING');
    state.set('status', 'PAUSED_WAITING_PLAYER');
    const options = {
      ...rules, status: 'PAUSED_WAITING_PLAYER' as const, isHost: true, lockedPlayers, turnOrder,
      currentTurn: 2, playerCardCounts: { 1: 1, 2: 2, 3: 1 }, deckRef: engine.deckRef,
      orphanHands: [{ originalClientId: 2, originalName: 'P2', cards }],
      activePlayers: lockedPlayers.filter(p => p.clientId !== 2),
    };
    return { ...game, options };
  };

  it('freezes the penalty and transfers the same decision to a replacement', () => {
    const { state, hands, options, submit } = pausedGame();
    submit(2, { type: 'DRAW_CARD' });
    submit(2, { type: 'PLAY_CARD', cardId: 'reply' });
    expect(state.toJSON()).toMatchObject({ currentTurn: 2, pendingDrawCount: 2 });
    renderHook(() => useSessionResilience({
      ...options, activePlayers: [...options.activePlayers, { clientId: 4, name: 'P2' }],
    }));
    expect(hands.get('4')).toEqual(options.orphanHands[0].cards);
    expect(state.toJSON()).toMatchObject({ currentTurn: 4, pendingDrawCount: 2, status: 'PLAYING' });
    expect(readOutcomes(state)).toEqual([]);
  });

  it.each([[false, false], [true, true], [true, false]])(
    'rechecks a new recipient on removal with Force Play %s and reply %s', (forcePlay, reply) => {
      const { state, hands, options } = pausedGame(4, forcePlay);
      if (reply) hands.set('3', [card('four', 'wild-draw4')]);
      const { result, rerender } = renderHook(() => useSessionResilience(options));
      const changes: unknown[] = [];
      state.observe(() => changes.push(state.toJSON()));
      act(() => result.current.continueWithout(2));
      const automatic = forcePlay && !reply;
      expect(changes).toMatchObject([{
        currentTurn: automatic ? 4 : 3, pendingDrawCount: automatic ? 0 : 2, status: 'PLAYING',
      }]);
      rerender();
      const peer = new Y.Doc();
      for (let i = 0; i < 2; i++) Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
      expect(readOutcomes(peer.getMap('gameState'))).toHaveLength(automatic ? 1 : 0);
      expect(peer.getMap('dealtHands').get('3')).toHaveLength(automatic ? 3 : 1);
    }
  );

  it('clears the pending penalty when too few players remain', () => {
    const { state, options } = pausedGame();
    const { result } = renderHook(() => useSessionResilience(options));
    act(() => result.current.continueWithout(2));
    expect(state.toJSON()).toMatchObject({ status: 'ENDED', pendingDrawCount: 0, endType: 'INSUFFICIENT_PLAYERS' });
    expect(readOutcomes(state)).toEqual([]);
  });

  it.each([
    ['draw2', 0, null, 2], ['wild-draw4', 0, null, 4],
    ['wild-draw4', 4, 100, 8], ['wild-draw4', 4, Infinity, 8],
  ] as const)('settles a winning %s on %i before scoring toward %s', (symbol, pending, scoreLimit, count) => {
    const { state, hands, engine, play } = setup(symbol, -1, { drawStacking: true, forcePlay: true, scoreLimit });
    hands.set('1', [card('play', symbol)]);
    hands.set('3', [card('reply', 'wild-draw4')]);
    state.set('pendingDrawCount', pending);
    if (pending) state.set('discardPile', [card('a', 'draw2'), card('b', 'draw2')]);
    if (scoreLimit) state.set('scores', { 1: 10 });
    engine.deckRef.current = Array.from({ length: 10 }, (_, i) => card(`five-${i}`));
    const snapshots: unknown[] = [];
    state.observe(() => snapshots.push([state.toJSON(), hands.get('3')?.length]));
    play();
    expect(snapshots).toMatchObject([[{
      currentTurn: 1, winner: 1, pendingDrawCount: 0,
      status: scoreLimit === Infinity ? 'ROUND_ENDED' : 'ENDED',
      playerCardCounts: { 1: 0, 3: count + 1 },
      drawOutcomes: [{ cause: symbol, initiator: 1, recipient: 3, count }],
      ...(scoreLimit ? { scores: { 1: 105 }, lastRoundPoints: 95 } : { endType: 'WIN' }),
    }, count + 1]]);
    expect((state.get('discardPile') as Card[]).at(-1)?.color).toBe(symbol === 'draw2' ? 'red' : 'blue');
  });

  it.each([false, true])('settles six in one transaction with Force Play %s', forcePlay => {
    const { state, hands, play, submit } = setup('draw2', 1, { drawStacking: true, forcePlay });
    hands.set('2', [card('four', 'wild-draw4'), card('keep2')]);
    hands.set('1', [card('play', 'draw2'), { ...card('blue'), color: 'blue' }, card('keep')]);
    play();
    const snapshots: unknown[] = [];
    const actions = doc.getMap('actions');
    state.observe(() => snapshots.push([
      state.get('currentTurn'), state.get('pendingDrawCount'), hands.get('3')?.length,
      readOutcomes(state).length, actions.get('2'), actions.get('3'),
    ]));
    submit(2, { type: 'PLAY_CARD', cardId: 'four', chosenColor: 'blue' });
    if (!forcePlay) {
      expect(snapshots.shift()).toEqual([3, 6, 1, 0, null, undefined]);
      submit(3, { type: 'DRAW_CARD' });
    }
    expect(snapshots).toEqual([[1, 0, 7, 1, null, forcePlay ? undefined : null]]);
    expect(readOutcomes(state)).toEqual([
      { id: expect.any(String), cause: 'wild-draw4', recipient: 3, initiator: 2, count: 6 },
    ]);
    expect(state.get('playerCardCounts')).toEqual({ 1: 2, 2: 1, 3: 7 });
    submit(1, { type: 'PLAY_CARD', cardId: 'keep' });
    expect(state.get('currentTurn')).toBe(1);
    submit(1, { type: 'PLAY_CARD', cardId: 'blue' });
    expect(state.get('currentTurn')).toBe(2);
  });

  it.each([0, 1, 3, 6])('clears a penalty with %i available cards after recycling', available => {
    const { state, hands, engine, submit } = setup('5', -1, { drawStacking: true });
    const top = card('top', 'wild-draw4');
    state.set('pendingDrawCount', 6);
    state.set('lastPlayedBy', 2);
    state.set('discardPile', [...Array.from({ length: available }, (_, i) => card(String(i), 'wild')), top]);
    engine.deckRef.current = [];
    submit(1, { type: 'DRAW_CARD' });
    expect(state.toJSON()).toMatchObject({
      currentTurn: 3, pendingDrawCount: 0, discardPile: [top], playerCardCounts: { 1: 2 + available },
    });
    expect(hands.get('1')).toHaveLength(2 + available);
    expect(hands.get('1')?.slice(2).every(c => c.color === undefined)).toBe(true);
    expect(readOutcomes(state)).toMatchObject([{ initiator: 2, recipient: 1, count: available }]);
  });

  describe.each([false, true])('stacking with Force Play %s', forcePlay => {
    it.each([1, -1])('passes +2, +2, +4 in direction %i', direction => {
      const { state, hands, play, submit } = setup('draw2', direction, { drawStacking: true, forcePlay });
      const [second, third] = direction === 1 ? [2, 3] : [3, 2];
      hands.set('1', [card('play', 'draw2'), { ...card('low', 'draw2'), color: 'blue' }, card('wild', 'wild')]);
      hands.set(String(second), [card('reply', 'draw2'), card('b')]);
      hands.set(String(third), [card('four', 'wild-draw4'), card('c')]);
      play();
      expect(state.toJSON()).toMatchObject({ currentTurn: second, pendingDrawCount: 2 });
      submit(second, { type: 'PLAY_CARD', cardId: 'reply' });
      expect(state.toJSON()).toMatchObject({ currentTurn: third, pendingDrawCount: 4 });
      expect(readOutcomes(state)).toEqual([]);
      submit(third, { type: 'PLAY_CARD', cardId: 'four', chosenColor: 'blue' });
      expect(state.toJSON()).toMatchObject({
        currentTurn: forcePlay ? second : 1, pendingDrawCount: forcePlay ? 0 : 8, lastPlayedBy: third,
      });
      expect(hands.get('1')).toHaveLength(forcePlay ? 10 : 2);
    });

    it('wraps back to the previous player in heads-up play', () => {
      const { state, hands, play, submit } = setup('draw2', 1, { drawStacking: true, forcePlay });
      state.set('turnOrder', [1, 2]);
      hands.set('2', [card('reply', 'wild-draw4'), card('keep2')]);
      play();
      submit(2, { type: 'PLAY_CARD', cardId: 'reply', chosenColor: 'red' });
      expect(state.toJSON()).toMatchObject({ currentTurn: forcePlay ? 2 : 1, pendingDrawCount: forcePlay ? 0 : 6 });
      expect(hands.get('1')).toHaveLength(forcePlay ? 7 : 1);
    });
  });

  it.each([[false, false], [false, true], [true, true], [true, false]])(
    'opens and rotates with Force Play %s and reply %s', (forcePlay, reply) => {
      const { state, hands, engine, submit } = setup('5', 1, { drawStacking: true, forcePlay });
      vi.spyOn(deck, 'shuffle').mockImplementation(cards => cards);
      const deal = (symbol: Card['symbol']) => [
        card('a', reply ? 'draw2' : '5'), card('b', reply ? 'wild-draw4' : '5'), card('c'),
        card('top', symbol), card('d'), card('e'),
      ];
      vi.spyOn(deck, 'createDeck').mockReturnValueOnce(deal('draw2')).mockReturnValueOnce(deal('draw2'))
        .mockReturnValueOnce(deal('wild-draw4'));
      for (const starter of [1, 2]) {
        act(starter === 1 ? engine.initializeGame : engine.initializeRound);
        const automatic = forcePlay && !reply;
        expect(state.toJSON()).toMatchObject({
          currentTurn: automatic ? starter + 1 : starter, pendingDrawCount: automatic ? 0 : 2, lastPlayedBy: null,
        });
        expect(hands.get(String(starter))).toHaveLength(automatic ? 3 : 1);
        if (!automatic) {
          expect(readOutcomes(state)).toEqual([]);
          submit(starter, { type: 'DRAW_CARD' });
          if (forcePlay) {
            expect(state.get('pendingDrawCount')).toBe(2);
            expect(readOutcomes(state)).toEqual([]);
            continue;
          }
        }
        expect(readOutcomes(state)).toMatchObject([{ cause: 'draw2', recipient: starter, initiator: null, count: 2 }]);
      }
      act(engine.initializeRound);
      expect(state.toJSON()).toMatchObject({ currentTurn: 3, pendingDrawCount: 0, drawOutcomes: [], discardPile: [card('d')] });
      expect(engine.deckRef.current).toContainEqual(card('top', 'wild-draw4'));
    }
  );

  it.each([[false, false], [false, true], [true, false], [true, true]])(
    'agrees on acceptance with Force Play %s and reply %s', (forcePlay, reply) => {
      const rules = { drawStacking: true, forcePlay };
      const { state, hands, submit } = setup('draw2', 1, rules);
      const hand = [card('two', 'draw2'), card('wild', 'wild')];
      if (reply) hand.push(card('four', 'wild-draw4'));
      hands.set('1', hand);
      state.set('pendingDrawCount', 4);
      state.set('discardPile', [card('top', 'wild-draw4')]);
      const { result } = renderHook(() => useGamePlay(1, { ...rules, hand }));
      expect(hand.filter(result.current.canPlayCard)).toHaveLength(Number(reply));
      const blocked = forcePlay && reply;
      expect(result.current.canDraw).toBe(!blocked);
      const before = state.toJSON();
      submit(1, { type: 'DRAW_CARD' });
      expect(doc.getMap('actions').get('1')).toBeNull();
      if (blocked) expect(state.toJSON()).toEqual(before);
      else expect(state.toJSON()).toMatchObject({ currentTurn: 2, pendingDrawCount: 0 });
      expect(hands.get('1')).toHaveLength(hand.length + (blocked ? 0 : 4));
    }
  );

  it('clears invalid remote replies without changing gameplay', () => {
    const { state, hands } = setup('wild-draw4', 1, { drawStacking: true });
    state.set('pendingDrawCount', 4);
    state.set('discardPile', [card('top', 'wild-draw4')]);
    const before = [state.toJSON(), hands.toJSON()];
    const actions = doc.getMap('actions');
    for (const [id, cardId, chosenColor] of [
      ['2', 'two', 'blue'], ['1', 'two', 'blue'], ['1', 'keep', 'red'],
      ['1', 'play', undefined], ['1', 'play', 'purple'],
    ] as const) {
      actions.set(id, { type: 'PLAY_CARD', cardId, chosenColor });
      expect(actions.get(id)).toBeNull();
      expect([state.toJSON(), hands.toJSON()]).toEqual(before);
    }
  });

  it('clears an unknown remote action without consuming a pending penalty', () => {
    const { state, hands, play, engine } = setup('draw2', 1, { drawStacking: true });
    play();
    const actions = doc.getMap('actions');
    const before = [state.toJSON(), hands.toJSON(), [...engine.deckRef.current]];
    actions.set('2', { type: 'UNKNOWN' });
    expect(actions.get('2')).toBeNull();
    expect([state.toJSON(), hands.toJSON(), engine.deckRef.current]).toEqual(before);
  });

  it('ignores a stale host total when stacking is off', () => {
    const { state, hands, submit } = setup('5', 1, { drawStacking: false });
    state.set('pendingDrawCount', 4);
    state.set('discardPile', [card('top', 'wild-draw4')]);
    submit(1, { type: 'DRAW_CARD' });
    expect(hands.get('1')).toHaveLength(3);
    expect(readOutcomes(state)[0].cause).toBe('draw');
  });

  it('observes replicated totals only with stacking enabled', () => {
    const host = new Y.Doc();
    const { result, rerender } = renderHook(({ drawStacking }: Rules) => useGamePlay(1, { drawStacking }), {
      initialProps: { drawStacking: true } as Rules,
    });
    expect(result.current.pendingDrawCount).toBe(0);
    for (const total of [2, 6]) {
      host.getMap('gameState').set('pendingDrawCount', total);
      act(() => Y.applyUpdate(doc, Y.encodeStateAsUpdate(host)));
      expect(result.current.pendingDrawCount).toBe(total);
    }
    rerender({});
    expect(result.current.pendingDrawCount).toBe(0);
    rerender({ drawStacking: false });
    expect(result.current.pendingDrawCount).toBe(0);
  });

  it.each([false, true])('advances an ordinary draw with only the top discard left (stacking %s)', drawStacking => {
    const { state, hands, engine, submit } = setup('5', 1, { drawStacking });
    engine.deckRef.current = [];
    const before = hands.toJSON();
    submit(1, { type: 'DRAW_CARD' });
    expect(doc.getMap('actions').get('1')).toBeNull();
    expect(state.get('currentTurn')).toBe(2);
    expect(state.get('discardPile')).toEqual([card('top')]);
    expect(state.get('playerCardCounts')).toEqual({ 1: 2, 2: 1, 3: 1 });
    expect(hands.toJSON()).toEqual(before);
    expect(readOutcomes(state)).toEqual([]);
  });

  describe.each([{}, { drawStacking: false }])('standard rules %j', rules => {
    it.each([
      ['draw2', 2, 3], ['wild-draw4', 4, 3], ['skip', 0, 3], ['reverse', 0, 3],
    ] as const)('applies %s immediately', (symbol, count, turn) => {
      const { state, hands, play } = setup(symbol, 1, rules);
      play();
      expect(hands.get('2')).toHaveLength(1 + count);
      expect(state.get('currentTurn')).toBe(turn);
      expect(state.get('direction')).toBe(symbol === 'reverse' ? -1 : 1);
    });

    it.each(['draw2', 'wild-draw4'] as const)('scores a last %s before effects', symbol => {
      const { state, hands, play } = setup(symbol, 1, rules);
      hands.set('1', [card('play', symbol)]);
      play();
      expect(state.toJSON()).toMatchObject({ status: 'ROUND_ENDED', lastRoundPoints: 10, currentTurn: 1 });
      expect(hands.get('2')).toHaveLength(1);
      expect(readOutcomes(state)).toEqual([]);
    });

    it.each([false, true])('checks ordinary draws with Force Play %s', forcePlay => {
      const { state, hands, submit } = setup('5', 1, { ...rules, forcePlay });
      submit(1, { type: 'DRAW_CARD' });
      expect(hands.get('1')).toHaveLength(forcePlay ? 2 : 3);
      expect(state.get('currentTurn')).toBe(forcePlay ? 1 : 2);
    });

    it.each([
      ['draw2', 3, 2], ['skip', 1, 2], ['reverse', 1, 3], ['wild', 1, 1], ['wild-draw4', 1, 1],
    ] as const)('handles opening %s', (symbol, size, turn) => {
      const { state, hands, engine } = setup('5', 1, rules);
      vi.spyOn(deck, 'shuffle').mockImplementation(cards => cards);
      vi.spyOn(deck, 'createDeck').mockReturnValue([card('a'), card('b'), card('c'), card('top', symbol), card('d'), card('e')]);
      act(engine.initializeGame);
      expect(hands.get('1')).toHaveLength(size);
      expect(state.get('currentTurn')).toBe(turn);
      expect(state.get('discardPile')).toEqual([symbol === 'wild-draw4' ? card('d') : card('top', symbol)]);
    });
  });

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
