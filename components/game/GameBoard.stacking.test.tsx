import { createContext, useContext, useLayoutEffect } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { GameBoard } from '@/components/game/GameBoard';
import { useGameEngine } from '@/hooks/useGameEngine';
import { useGamePlay } from '@/hooks/useGamePlay';
import { useGameSettings } from '@/hooks/useGameSettings';
import { useGameState } from '@/hooks/useGameState';
import { usePlayerHand } from '@/hooks/usePlayerHand';
import { useDrawFeedback } from '@/hooks/useDrawFeedback';
import { useGameAudioFeedback } from '@/hooks/useGameAudioFeedback';
import type { Card } from '@/lib/game/cards';
import { readOutcomes } from '@/lib/game/drawOutcomes';

const Room = createContext<Y.Doc | null>(null);
vi.mock('@/components/providers/GameProvider', () => ({ useGame: () => ({ doc: useContext(Room) }) }));
const { playSound, speakText, sendMessage } = vi.hoisted(() => ({
  playSound: vi.fn(), speakText: vi.fn(), sendMessage: vi.fn(),
}));
vi.mock('@/lib/audio/playback', () => ({ playSound, speakText }));

const players = [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 }));
const card = (id: string, symbol: Card['symbol'] = '5'): Card => ({ id, symbol, color: 'red' });
const frames: [number | null, number][] = [];
beforeEach(() => {
  frames.length = 0;
  vi.clearAllMocks();
});

const setup = (reply: boolean, forcePlay = false, drawStacking = true) => {
  const doc = new Y.Doc();
  const state = doc.getMap('gameState');
  const hands = doc.getMap<Card[]>('dealtHands');
  const settings = doc.getMap('gameSettings');
  settings.set('drawStacking', drawStacking);
  settings.set('forcePlay', forcePlay);
  state.set('status', 'PLAYING');
  state.set('currentTurn', 1);
  state.set('turnOrder', [1, 2, 3]);
  state.set('discardPile', [card('top')]);
  state.set('playerCardCounts', { 1: 3, 2: 2, 3: 2 });
  hands.set('1', [card('two', 'draw2'), card('a'), card('b')]);
  hands.set('2', [card('reply', reply ? 'wild-draw4' : 'wild'), card('c')]);
  hands.set('3', [card('d'), card('e')]);
  const { result } = renderHook(() => useGameEngine({
    players, myClientId: 1, isHost: true, startingHandSize: 7, scoreLimit: null, forcePlay, drawStacking,
  }), { wrapper: ({ children }) => <Room.Provider value={doc}>{children}</Room.Provider> });
  result.current.deckRef.current = Array.from({ length: 10 }, (_, index) => card(`deck-${index}`));
  const play = () => act(() => { doc.getMap('actions').set('1', { type: 'PLAY_CARD', cardId: 'two' }); });
  return { doc, play };
};

const Board = ({ id }: { id: number }) => {
  const { settings } = useGameSettings();
  const { status, drawOutcomes, ...state } = useGameState();
  const { hand } = usePlayerHand({ myClientId: id });
  const { canDraw, canPlayCard, pendingDrawCount, submitAction } = useGamePlay(id, { ...settings, hand });
  const feedback = useDrawFeedback({ status, history: drawOutcomes, synced: true, roomId: 'room', myClientId: id, sendMessage, drawStacking: settings.drawStacking });
  useGameAudioFeedback({ ...state, myClientId: id, status, isMuted: false, drawStacking: settings.drawStacking });
  useLayoutEffect(() => { frames.push([state.currentTurn, pendingDrawCount]); });
  return <GameBoard {...state} settings={settings} players={players} myClientId={id} hostId={1} hand={hand} feedback={feedback}
    canDraw={canDraw} canPlayCard={canPlayCard} pendingDrawCount={pendingDrawCount}
    onPlayCard={(cardId, chosenColor) => submitAction({ type: 'PLAY_CARD', cardId, chosenColor })}
    onDrawCard={() => submitAction({ type: 'DRAW_CARD' })} />;
};

it('restores both settings rows on a reconnected board', () => {
  const { doc } = setup(true, true);
  doc.getMap('gameSettings').set('startingHandSize', 10);
  doc.getMap('gameSettings').set('scoreLimit', 200);
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
  render(<Room.Provider value={peer}><Board id={2} /></Room.Provider>);
  const basic = screen.getByRole('group', { name: 'Basic settings' });
  expect(screen.getByText('Discard')).toAppearBefore(basic);
  expect(basic).toHaveTextContent('10 cards');
  expect(basic).toHaveTextContent('200 pts');
  expect(basic).toAppearBefore(screen.getByRole('group', { name: 'House rules' }));
  expect(screen.getByRole('button', { name: 'Draw Stacking' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Force Play' })).toBeVisible();
  const update = vi.fn();
  peer.on('update', update);
  fireEvent.click(screen.getByRole('button', { name: 'Force Play' }));
  expect(screen.getByRole('tooltip')).toHaveTextContent('Force Play');
  expect(update).not.toHaveBeenCalled();
});

it('dismisses rule help on a disabled card tap without submitting an action', () => {
  const { doc } = setup(false);
  render(<Room.Provider value={doc}><Board id={2} /></Room.Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Manual penalty draws' }));
  expect(screen.getByRole('tooltip')).toBeVisible();
  const card = screen.getByRole('button', { name: 'red 5 card' });
  expect(card).toBeDisabled();
  // Disabled buttons receive pointer events but do not dispatch a click.
  fireEvent.pointerDown(card, { pointerType: 'touch' });
  expect(screen.queryByRole('tooltip')).toBeNull();
  expect(doc.getMap('actions').size).toBe(0);
});

it('shows identical optional turns without revealing a reply or triggering penalty feedback', () => {
  const views = [true, false].map(reply => {
    const { doc, play } = setup(reply);
    const view = render(<Room.Provider value={doc}><Board id={3} /></Room.Provider>);
    expect(screen.getByRole('button', { name: 'Manual penalty draws' })).toBeVisible();
    play();
    expect(screen.getByRole('button', { name: 'Manual penalty draws' })).toBeVisible();
    expect(screen.getByText('P2')).toHaveClass('text-yellow-400');
    expect(screen.getByRole('button', { name: /2 cards pending/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('status', { name: 'Card actions' })).toBeEmptyDOMElement();
    expect(screen.queryByText('SKIPPED')).toBeNull();
    const cues = view.container.textContent;
    view.unmount();
    return cues;
  });
  expect(views[0]).toEqual(views[1]);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(playSound).not.toHaveBeenCalledWith('/sounds/draw-card.mp3');
});

it('never prompts a skipped recipient during automatic settlement', () => {
  const { doc, play } = setup(false, true);
  render(<Room.Provider value={doc}><Board id={2} /></Room.Provider>);
  play();
  expect(frames.every(([turn, total]) => turn !== 2 && !total)).toBe(true);
  expect(speakText).not.toHaveBeenCalled();
  expect(screen.getByText('SKIPPED')).toBeVisible();
  expect(sendMessage.mock.calls).toEqual([['😭']]);
});

it.each([0, 1, 6, 32])('plays one live draw sound only for positive counts (%i)', count => {
  const { doc } = setup(false);
  const state = doc.getMap('gameState');
  const board = <Room.Provider value={doc}><Board id={2} /></Room.Provider>;
  const view = render(board);
  const outcome = { id: 'one', cause: 'wild-draw4', initiator: 1, recipient: 2, count };
  act(() => doc.transact(() => {
    state.set('playerCardCounts', { 1: 3, 2: 2 + count, 3: 2 });
    state.set('drawOutcomes', [outcome]);
  }));
  expect(screen.getAllByText('SKIPPED')).toHaveLength(1);
  view.unmount();
  render(board);
  expect(screen.queryByText('SKIPPED')).toBeNull();
  act(() => doc.transact(() => {
    state.set('status', 'ENDED');
    state.set('drawOutcomes', [outcome, { ...outcome, id: 'last' }]);
  }));
  expect(playSound.mock.calls).toEqual(count ? [['/sounds/draw-card.mp3']] : []);
  expect(sendMessage.mock.calls).toEqual([['😭']]);
});

it('keeps muted outcomes silent after unmute while reacting once as initiator', () => {
  const history = [{ id: 'a', initiator: 1, recipient: 2, cause: 'wild-draw4' as const, count: 6 }];
  const view = renderHook(({ isMuted, live }) => useDrawFeedback({
    history: live ? history : [], synced: true, roomId: 'room', status: 'PLAYING',
    myClientId: 1, sendMessage, drawStacking: true, isMuted,
  }), { initialProps: { isMuted: true, live: false } });
  view.rerender({ isMuted: true, live: true });
  view.rerender({ isMuted: false, live: true });
  expect(playSound).not.toHaveBeenCalled();
  expect(sendMessage.mock.calls).toEqual([['😈']]);
});

describe.each([1, 2])('recipient P%i', recipient => {
  it.each([
    [true, false, true], [true, true, true], [true, true, false], [false, false, true],
  ])('replicates stacking %s, Force Play %s, legal reply %s', (drawStacking, forcePlay, reply) => {
    const { doc: host } = setup(true, forcePlay, drawStacking);
    const second = recipient === 1 ? 2 : 1;
    const state = host.getMap('gameState');
    state.set('turnOrder', [3, second, recipient]);
    state.set('currentTurn', 3);
    state.set('playerCardCounts', { 1: 2, 2: 2, 3: 2 });
    const hands = host.getMap<Card[]>('dealtHands');
    hands.set('3', [card('first', 'draw2'), card('keep3')]);
    hands.set(String(second), [card('second', 'wild-draw4'), card('keep2')]);
    hands.set(String(recipient), [card('reply', reply ? 'wild-draw4' : 'draw2'), card('keep')]);

    const docs = [host, new Y.Doc(), new Y.Doc()];
    const sync = () => act(() => {
      for (const peer of docs.slice(1)) Y.applyUpdate(host, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(host)));
      for (const peer of docs.slice(1)) Y.applyUpdate(peer, Y.encodeStateAsUpdate(host, Y.encodeStateVector(peer)));
    });
    sync();
    const boards = docs.map((doc, index) => {
      const view = render(<Room.Provider value={doc}><Board id={index + 1} /></Room.Provider>);
      const ui = within(view.container);
      const dialog = ui.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; };
      expect(ui.getByRole('group', { name: 'Basic settings' })).toHaveTextContent(/7 cards.*Single Round/);
      expect(Boolean(ui.queryByRole('button', { name: 'Manual penalty draws' }))).toBe(drawStacking && !forcePlay);
      expect(Boolean(ui.queryByRole('button', { name: 'Force Play' }))).toBe(forcePlay);
      return ui;
    });
    if (drawStacking) {
      fireEvent.click(boards[1].getByRole('button', { name: 'Draw Stacking' }));
      sync();
      expect(boards[1].getByRole('tooltip')).toBeVisible();
      expect(boards[0].queryByRole('tooltip')).toBeNull();
    }
    const stackFour = (id: number) => {
      const ui = boards[id - 1];
      fireEvent.click(ui.getByRole('button', { name: 'Wild +4' }));
      fireEvent.click(ui.getByRole('button', { name: 'Choose Red' }));
      sync();
    };
    fireEvent.click(boards[2].getByRole('button', { name: 'red draw2 card' }));
    sync();
    if (drawStacking) {
      const deck = boards[second - 1].getByRole('button', { name: /2 cards pending/ });
      expect(deck).toHaveAttribute('aria-disabled', String(forcePlay));
      stackFour(second);
      if (!forcePlay || reply) {
        const accept = boards[recipient - 1].getByRole('button', { name: /6 cards pending/ });
        expect(accept).toHaveAttribute('aria-disabled', String(forcePlay));
        if (forcePlay) stackFour(recipient);
        else {
          fireEvent.click(accept);
          sync();
        }
      }
    }
    const extended = drawStacking && forcePlay && reply;
    const target = !drawStacking ? second : extended ? 3 : recipient;
    const count = !drawStacking ? 2 : extended ? 10 : 6;
    for (const doc of docs) {
      const snapshot = doc.getMap('gameState');
      expect(snapshot.toJSON()).toEqual(state.toJSON());
      expect(snapshot.get('pendingDrawCount')).toBe(0);
      expect(readOutcomes(snapshot)).toMatchObject([{ recipient: target, count }]);
      expect(doc.getMap('dealtHands').get(String(target))).toHaveLength(count + (extended ? 1 : 2));
    }
  });
});
