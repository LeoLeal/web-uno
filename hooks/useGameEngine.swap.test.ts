import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { useGameEngine } from '@/hooks/useGameEngine';
import { readSwapOutcomes } from '@/lib/game/swapOutcomes';
import { readOutcomes } from '@/lib/game/drawOutcomes';
import * as deck from '@/lib/game/deck';
import type { Card } from '@/lib/game/cards';

let doc: Y.Doc;
vi.mock('@/components/providers/GameProvider', () => ({ useGame: () => ({ doc }) }));
beforeEach(() => { doc = new Y.Doc(); });
afterEach(() => { vi.restoreAllMocks(); });

const players = [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 }));
const seven: Card = { id: 'a', symbol: '7', color: 'red' };
const zero: Card = { id: 'zero', symbol: '0', color: 'red' };
const playZero = { type: 'PLAY_CARD', cardId: zero.id };
const rest: Card[] = [{ ...seven, id: 'b' }, { id: 'five', symbol: '5', color: 'blue' }];
const top: Card = { id: 'top', symbol: '3', color: 'red' };
const targetHand: Card[] = [{ id: 'two', symbol: '2', color: 'blue' }];
const play = { type: 'PLAY_CARD', cardId: seven.id, swapTargetId: 3 };

const setup = (options: Partial<Parameters<typeof useGameEngine>[0]> = {}) => {
  const state = doc.getMap('gameState');
  const hands = doc.getMap<Card[]>('dealtHands');
  const actions = doc.getMap('actions');
  state.set('status', 'PLAYING');
  state.set('currentTurn', 1);
  state.set('turnOrder', [1, 2, 3]);
  state.set('lockedPlayers', players);
  state.set('direction', 1);
  state.set('playerCardCounts', { 1: 3, 2: 1, 3: 1 });
  state.set('discardPile', [top]);
  state.set('scores', { 1: 10, 2: 0, 3: 0 });
  state.set('pendingDrawCount', 0);
  hands.set('1', [seven, ...rest]);
  hands.set('2', [{ ...top, id: 'three' }]);
  hands.set('3', targetHand);
  actions.set('2', { type: 'DRAW_CARD' });
  const { result } = renderHook(() => useGameEngine({
    isPlayerConnected: id => (options.players ?? players).some(player => player.clientId === id),
    players, isHost: true, myClientId: 1, startingHandSize: 1, scoreLimit: null, sevenSwap: true, ...options,
  }));
  const engine = result.current;
  engine.deckRef.current = [{ ...top, id: 'deck' }];
  const submit = (action: unknown) => act(() => { actions.set('1', action); });
  const expectRejected = (action: unknown) => {
    const before = structuredClone([state.toJSON(), hands.toJSON(), engine.deckRef.current]);
    submit(action);
    expect(actions.toJSON()).toEqual({ 1: null, 2: { type: 'DRAW_CARD' } });
    expect([state.toJSON(), hands.toJSON(), engine.deckRef.current]).toEqual(before);
  };
  return { state, hands, engine, submit, expectRejected };
};

const setupZero = (options: Partial<Parameters<typeof useGameEngine>[0]> = {}) => {
  const game = setup({ zeroSwap: true, ...options });
  game.hands.set('1', [zero, ...rest]);
  return game;
};

it.each(['illegal', 'out of turn', 'unowned', 'pending', 'paused', 'disconnected', 'duplicate',
  'orphan', 'missing hand', 'empty hand', 'missing name', 'missing actor'])(
  'rejects a zero without changing the game: %s', reason => {
    const { state, hands, expectRejected } = setupZero({
      drawStacking: true, players: reason === 'disconnected' ? players.slice(0, 2) : players,
    });
    if (reason === 'illegal') state.set('discardPile', [{ ...top, color: 'blue' }]);
    if (reason === 'out of turn') state.set('currentTurn', 2);
    if (reason === 'paused') state.set('status', 'PAUSED_WAITING_PLAYER');
    if (reason === 'pending') {
      state.set('discardPile', [{ ...top, symbol: 'draw2' }]);
      state.set('pendingDrawCount', 2);
    }
    if (reason === 'duplicate') state.set('turnOrder', [1, 2, 2]);
    if (reason === 'orphan') state.set('orphanHands', [{ originalClientId: 3, cards: targetHand }]);
    if (reason === 'missing hand') hands.delete('3');
    if (reason === 'empty hand') hands.set('3', []);
    if (reason === 'missing name') state.set('lockedPlayers', players.slice(0, 2));
    if (reason === 'missing actor') state.set('turnOrder', [2, 3]);
    expectRejected(reason === 'unowned' ? { ...playZero, cardId: 'unknown' } : playZero);
  },
);

it.each([true, false])('rotates only the resumed seats (replacement: %s)', replace => {
  const roster = players.slice(0, 2);
  if (replace) roster.push({ clientId: 4, name: 'New', isHost: false });
  const { state, hands, submit } = setupZero({ players: roster });
  state.set('turnOrder', roster.map(p => p.clientId));
  state.set('lockedPlayers', roster);
  hands.delete('3');
  if (replace) hands.set('4', targetHand);
  submit(playZero);
  expect(hands.get('2')).toEqual(rest);
  expect(hands.get('1')).toEqual(replace ? targetHand : [{ ...top, id: 'three' }]);
  expect(hands.has('3')).toBe(false);
  const outcome = readSwapOutcomes(state)[0];
  expect(outcome.kind === 'zero' && outcome.transfers.map(t => t.recipientName))
    .toEqual(replace ? ['P2', 'New', 'P1'] : ['P2', 'P1']);
});

it.each([1, -1])('commits a single complete rotation to a peer in direction %i', direction => {
  const { state, engine } = setupZero();
  state.set('direction', direction);
  const beforeDeck = [...engine.deckRef.current];
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
  const actions = peer.getMap('actions');
  actions.set('1', { ...playZero, swapTargetId: 99 });
  const snapshots: unknown[] = [];
  peer.on('update', () => snapshots.push({
    action: actions.get('1'), hands: peer.getMap('dealtHands').toJSON(), state: peer.getMap('gameState').toJSON(),
  }));
  doc.on('update', (update: Uint8Array) => Y.applyUpdate(peer, update));
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)));
  const three = [{ ...top, id: 'three' }];
  const recipients = direction === 1 ? [2, 3, 1] : [3, 1, 2];
  expect(snapshots).toMatchObject([{
    action: null,
    hands: direction === 1 ? { 1: targetHand, 2: rest, 3: three } : { 1: three, 2: targetHand, 3: rest },
    state: {
      direction, currentTurn: recipients[0], turnOrder: [1, 2, 3], lastPlayedBy: 1, discardPile: [top, zero],
      scores: { 1: 10, 2: 0, 3: 0 }, playerCardCounts: { 1: 1, 2: 1, 3: 1, [recipients[0]]: 2 },
      swapOutcomes: [{ id: expect.any(String), initiator: 1, kind: 'zero',
        transfers: recipients.map((recipientId, i) => ({ giverId: i + 1, recipientId, recipientName: `P${recipientId}` })) }],
    },
  }]);
  expect(readOutcomes(state)).toEqual([]);
  expect(engine.deckRef.current).toEqual(beforeDeck);
});

it.each([false, undefined])('keeps zeros ordinary when zeroSwap is %s', zeroSwap => {
  const { state, hands, submit } = setupZero({ zeroSwap });
  submit(playZero);
  expect(hands.toJSON()).toEqual({ 1: rest, 2: [{ ...top, id: 'three' }], 3: targetHand });
  expect(state.toJSON()).toMatchObject({
    currentTurn: 2, discardPile: [top, zero], playerCardCounts: { 1: 2, 2: 1, 3: 1 },
  });
  expect(readSwapOutcomes(state)).toEqual([]);
});

it('requires the only playable zero and still requires a target for the next seven', () => {
  const { state, hands, submit, expectRejected } = setupZero({ forcePlay: true });
  state.set('discardPile', [{ ...top, symbol: '0', color: 'green' }]);
  hands.set('1', [zero, seven, rest[1]]);
  expectRejected({ type: 'DRAW_CARD' });
  submit(playZero);
  expect(hands.get('2')).toEqual([seven, rest[1]]);
  expect(readSwapOutcomes(state)).toHaveLength(1);
  const actions = doc.getMap('actions');
  act(() => { actions.set('2', { type: 'PLAY_CARD', cardId: seven.id }); });
  expect(state.get('currentTurn')).toBe(2);
  expect(readSwapOutcomes(state)).toHaveLength(1);
  act(() => { actions.set('2', play); });
  expect(readSwapOutcomes(state)[1]).toMatchObject({ initiator: 2, target: 3 });
});

const limits = [seven, zero].flatMap(card => [null, 15, 100, Infinity].map(scoreLimit => ({ card, scoreLimit })));
it.each(limits)('resets swap history on opening $card.symbol with limit $scoreLimit', ({ card, scoreLimit }) => {
  const { state, engine, hands } = setup({ scoreLimit, zeroSwap: true });
  vi.spyOn(deck, 'shuffle').mockImplementation(cards => cards);
  vi.spyOn(deck, 'createDeck').mockImplementation(() => [...rest, ...targetHand, card]);
  const checkDeal = (initialize: () => void, starter: number) => {
    state.set('swapOutcomes', [{ id: 'old', initiator: 1, target: 3 }]);
    act(initialize);
    expect(state.toJSON()).toMatchObject({
      discardPile: [card], currentTurn: starter, lastPlayedBy: null, swapOutcomes: [], drawOutcomes: [],
    });
    expect(hands.toJSON()).toEqual({ 1: [rest[0]], 2: [rest[1]], 3: targetHand });
  };
  checkDeal(engine.initializeGame, 1);
  if (scoreLimit !== null) checkDeal(engine.initializeRound, 2);
});

it.each(limits)('wins with a final $card.symbol at limit $scoreLimit', ({ card, scoreLimit }) => {
  const { state, hands, submit } = setup({ scoreLimit, zeroSwap: true });
  hands.set('1', [card]);
  state.set('playerCardCounts', { 1: 1, 2: 1, 3: 1 });
  submit({ type: 'PLAY_CARD', cardId: card.id, ...(scoreLimit === 15 && { swapTargetId: 3 }) });
  expect(state.toJSON()).toMatchObject({
    status: scoreLimit === null || scoreLimit === 15 ? 'ENDED' : 'ROUND_ENDED',
    winner: 1, currentTurn: 1, lastPlayedBy: 1, discardPile: [top, card],
    playerCardCounts: { 1: 0, 2: 1, 3: 1 },
    ...(scoreLimit === null ? { endType: 'WIN' } : { lastRoundPoints: 5, scores: { 1: 15 } }),
  });
  expect(hands.toJSON()).toEqual({ 1: [], 2: [{ ...top, id: 'three' }], 3: targetHand });
  expect(readSwapOutcomes(state)).toEqual([]);
  expect(readOutcomes(state)).toEqual([]);
});

it.each([[1, 2], [-1, 3]])('commits one complete exchange in direction %i', (direction, next) => {
  const { state, engine } = setup();
  state.set('direction', direction);
  const deck = [...engine.deckRef.current];
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
  const peerState = peer.getMap('gameState');
  const peerHands = peer.getMap<Card[]>('dealtHands');
  const actions = peer.getMap('actions');
  actions.set('1', play);
  const snapshots: unknown[] = [];
  // Echoing the original action back to its author can also run a no-op transaction.
  peer.on('update', () => {
    snapshots.push({ state: peerState.toJSON(), hands: peerHands.toJSON(), action: actions.get('1') });
  });
  doc.on('update', (update: Uint8Array) => Y.applyUpdate(peer, update));
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)));
  expect(snapshots).toMatchObject([{
    action: null,
    state: {
      currentTurn: next, direction, turnOrder: [1, 2, 3], lastPlayedBy: 1, discardPile: [top, seven],
      playerCardCounts: { 1: 1, 2: 1, 3: 2 }, scores: { 1: 10, 2: 0, 3: 0 },
      swapOutcomes: [{ id: expect.any(String), initiator: 1, target: 3 }],
    },
    hands: { 1: targetHand, 2: [{ ...top, id: 'three' }], 3: rest },
  }]);
  const discarded = (peerState.get('discardPile') as Card[]).at(-1)!;
  const ids = (cards: Card[]) => cards.map(card => card.id).sort();
  expect(ids([...peerHands.get('1')!, ...peerHands.get('3')!, discarded]))
    .toEqual(ids([seven, ...rest, ...targetHand]));
  expect(readSwapOutcomes(peerState)).toHaveLength(1);
  expect(readOutcomes(peerState)).toEqual([]);
  expect(engine.deckRef.current).toEqual(deck);
});

it.each([false, undefined, true])('ignores irrelevant targets with sevenSwap %s', sevenSwap => {
  const { state, hands, submit } = setup({ sevenSwap });
  const ordinary = sevenSwap ? { ...seven, symbol: '8' as const } : seven;
  hands.set('1', [ordinary, ...rest]);
  submit({ ...play, swapTargetId: 99 });
  expect(hands.get('1')).toEqual(rest);
  expect(hands.get('3')).toEqual(targetHand);
  expect(state.toJSON()).toMatchObject({ discardPile: [top, ordinary], currentTurn: 2, playerCardCounts: { 1: 2 } });
  expect(readSwapOutcomes(state)).toEqual([]);
});

it.each(['illegal', 'out of turn', 'unowned', 'paused', 'draw2', 'wild-draw4'])(
  'does not let a valid target bypass the rules: %s', reason => {
    const { state, expectRejected } = setup({ drawStacking: true });
    if (reason === 'illegal') state.set('discardPile', [{ ...top, color: 'blue' }]);
    if (reason === 'out of turn') state.set('currentTurn', 2);
    if (reason === 'paused') state.set('status', 'PAUSED_WAITING_PLAYER');
    if (reason === 'draw2' || reason === 'wild-draw4') {
      state.set('discardPile', [{ ...top, symbol: reason }]);
      state.set('pendingDrawCount', 4);
    }
    expectRejected(reason === 'unowned' ? { ...play, cardId: 'unknown' } : play);
  },
);

it('enforces Force Play and requires a target for the only playable seven', () => {
  const { hands, state, expectRejected, submit } = setup({ forcePlay: true });
  hands.set('1', [seven, rest[1]]);
  state.set('playerCardCounts', { 1: 2, 2: 1, 3: 1 });
  expectRejected({ type: 'DRAW_CARD' });
  expectRejected({ type: 'PLAY_CARD', cardId: seven.id });
  submit(play);
  expect(hands.get('1')).toEqual(targetHand);
  expect(hands.get('3')).toEqual([rest[1]]);
  expect(readSwapOutcomes(state)).toHaveLength(1);
});

it.each([undefined, null, '3', 3.5, NaN, {}, 1, 99])('rejects invalid target %j without writes', target => {
  const { expectRejected } = setup();
  expectRejected(target === undefined ? { type: 'PLAY_CARD', cardId: seven.id } : { ...play, swapTargetId: target });
});

it.each(['inactive', 'disconnected', 'orphan', 'replaced', 'missing hand', 'empty hand'])(
  'rejects a target that is unavailable: %s', reason => {
    const { state, hands, expectRejected } = setup({ players: reason === 'disconnected' ? players.slice(0, 2) : players });
    if (reason === 'inactive') state.set('turnOrder', [1, 2]);
    if (reason === 'orphan') state.set('orphanHands', [{ originalClientId: 3, cards: targetHand }]);
    if (reason === 'replaced') {
      state.set('turnOrder', [1, 2, 4]);
      hands.set('4', targetHand);
    }
    if (reason === 'missing hand') hands.delete('3');
    if (reason === 'empty hand') hands.set('3', []);
    expectRejected(play);
  },
);
