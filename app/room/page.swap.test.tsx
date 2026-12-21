import { createContext, useContext, type ReactNode } from 'react';
import { act, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import RoomPage from '@/app/room/page';
import styles from '@/components/game/DiscardPile.module.css';
import trail from '@/components/game/DrawTrail.module.css';
import type { Card } from '@/lib/game/cards';
import type { ChatMessage } from '@/lib/websocket/ChatNetwork';
import { CHAT_MESSAGE_DURATION_MS } from '@/lib/game/constants';
import { recordOutcome } from '@/lib/game/drawOutcomes';

const Peer = createContext<{ doc: Y.Doc; id: number } | null>(null);
const players = [1, 2, 3].map(clientId => ({ clientId, name: `Player ${clientId}`, isHost: clientId === 1 }));
vi.mock('@/components/providers/GameProvider', () => ({
  GameProvider: ({ children }: { children: ReactNode }) => children,
  useGame: () => useContext(Peer),
}));
vi.mock('@/hooks/useRoom', () => ({
  useRoom: () => {
    const { id } = useContext(Peer)!;
    return {
      players, isSynced: true, myClientId: id, hostId: 1, amIHost: id === 1, updateMyState: vi.fn(),
      isPlayerConnected: (clientId: number) => players.some(player => player.clientId === clientId),
    };
  },
}));
const { playSound, sendMessage } = vi.hoisted(() => ({ playSound: vi.fn(), sendMessage: vi.fn() }));
vi.mock('@/lib/audio/playback', () => ({ playSound, speakText: vi.fn() }));
const listeners = new Map<number, (message: ChatMessage) => void>();
vi.mock('@/lib/websocket/ChatNetwork', () => ({
  ChatNetwork: class {
    constructor(private roomId: string, private id: number, private receive: (message: ChatMessage) => void) {}
    connect() { listeners.set(this.id, this.receive); }
    disconnect() { listeners.delete(this.id); }
    sendMessage(text: string) {
      sendMessage(this.id, text);
      const message = { id: `${this.roomId}-${sendMessage.mock.calls.length}`, clientId: this.id, text, timestamp: Date.now() };
      listeners.forEach(receive => receive(message));
    }
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  listeners.clear();
});

const mount = (doc: Y.Doc, id: number) => {
  const view = render(
    <Peer.Provider value={{ doc, id }}>
      <MemoryRouter initialEntries={['/room/test-room']}>
        <Routes><Route path="/room/:id" element={<RoomPage />} /></Routes>
      </MemoryRouter>
    </Peer.Provider>,
  );
  const ui = within(view.container);
  fireEvent.change(ui.getByLabelText('Your name'), { target: { value: `Player ${id}` } });
  fireEvent.click(ui.getByText('Join Lobby'));
  return ui;
};

const sync = (from: Y.Doc, to: Y.Doc) => {
  act(() => { Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to))); });
};

const setup = (sevenSwap: boolean | undefined) => {
  const host = new Y.Doc();
  const guest = new Y.Doc();
  const state = host.getMap('gameState');
  const hands = host.getMap<Card[]>('dealtHands');
  if (sevenSwap !== undefined) host.getMap('gameSettings').set('sevenSwap', sevenSwap);
  state.set('status', 'PLAYING');
  state.set('turnOrder', [1, 2, 3]);
  state.set('lockedPlayers', players);
  state.set('currentTurn', 2);
  state.set('discardPile', [{ id: 'top', symbol: '5', color: 'red' }]);
  state.set('playerCardCounts', { 1: 1, 2: 3, 3: 2 });
  hands.set('1', [{ id: 'two', symbol: '2', color: 'green' }]);
  hands.set('2', [
    { id: 'seven', symbol: '7', color: 'red' }, { id: 'blue', symbol: '3', color: 'blue' },
    { id: 'yellow', symbol: '4', color: 'yellow' },
  ]);
  hands.set('3', [{ id: '8', symbol: '8', color: 'green' }, { id: '9', symbol: '9', color: 'green' }]);
  sync(host, guest);
  const target = mount(host, 1);
  const actor = mount(guest, 2);
  const playSeven = () => fireEvent.click(actor.getByRole('button', { name: 'red 7 card' }));
  const confirm = () => {
    fireEvent.click(actor.getByRole('button', { name: /Swap with player 1/ }));
    sync(guest, host);
    sync(host, guest);
  };
  return { host, guest, target, actor, playSeven, confirm };
};

it.each([true, false, undefined])('synchronizes a guest seven across three clients with sevenSwap %s', enabled => {
  const { host, guest, target, actor, playSeven } = setup(enabled);
  const peer = new Y.Doc();
  sync(host, peer);
  const observer = mount(peer, 3);
  const actions = guest.getMap('actions');
  const submitted = vi.fn();
  actions.observe(() => {
    const action = actions.get('2');
    if (action) submitted(action);
  });
  playSeven();
  for (const ui of [target, observer]) {
    expect(ui.queryByRole('dialog', { name: 'Swap hands' })).toBeNull();
  }
  if (enabled) {
    expect(submitted).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();
    fireEvent.click(actor.getByRole('button', { name: /Swap with player 1/ }));
  }
  expect(actor.queryByRole('dialog', { name: 'Swap hands' })).toBeNull();
  expect(submitted).toHaveBeenCalledExactlyOnceWith({
    type: 'PLAY_CARD', cardId: 'seven', ...(enabled && { swapTargetId: 1 }),
  });
  sync(guest, host);
  sync(host, guest);
  sync(host, peer);
  const counts = enabled ? { 1: 2, 2: 1, 3: 2 } : { 1: 1, 2: 2, 3: 2 };
  for (const doc of [host, guest, peer]) {
    expect(doc.getMap('gameState').toJSON()).toMatchObject({
      currentTurn: 3, lastPlayedBy: 2, playerCardCounts: counts,
    });
    expect(doc.getMap('dealtHands').toJSON()).toEqual(host.getMap('dealtHands').toJSON());
    expect(doc.getMap('actions').get('2')).toBeNull();
  }
  expect(observer.getByText('Your Turn!')).toBeVisible();
  expect(sendMessage.mock.calls).toEqual(enabled ? [[1, '🔄'], [2, '🔄']] : []);
  expect(observer.queryAllByText('🔄')).toHaveLength(enabled ? 2 : 0);
  expect(target.queryAllByText('🔄')).toHaveLength(enabled ? 1 : 0);
  expect(actor.queryAllByText('🔄')).toHaveLength(enabled ? 1 : 0);
});

it('moves hands and UNO indicators together, animating only the initiating discard', () => {
  const { target, actor, playSeven, confirm } = setup(true);
  const fans = (ui: typeof target) => within(ui.getByRole('region', { name: 'Opponents' })).getAllByAltText('Card back');
  expect(actor.getByText('UNO!')).toBeVisible();
  expect(fans(actor)).toHaveLength(3);
  expect(fans(target)).toHaveLength(5);
  playSeven();
  confirm();
  expect(actor.getByRole('button', { name: 'green 2 card' })).toBeVisible();
  expect(actor.queryByRole('button', { name: 'blue 3 card' })).toBeNull();
  expect(target.getByRole('button', { name: 'blue 3 card' })).toBeVisible();
  expect(target.getByRole('button', { name: 'yellow 4 card' })).toBeVisible();
  expect(target.queryByRole('button', { name: 'green 2 card' })).toBeNull();
  expect(fans(actor)).toHaveLength(4);
  expect(fans(target)).toHaveLength(3);
  expect(target.getByText('UNO!')).toBeVisible();
  expect(actor.queryByText('UNO!')).toBeNull();
  expect(actor.getByAltText('red 7 card').parentElement?.parentElement).toHaveClass(styles.enterFromBottom);
  expect(target.getByAltText('red 7 card').parentElement?.parentElement).toHaveClass(styles.enterFromTop);
  for (const ui of [actor, target]) {
    expect(ui.getByRole('status', { name: 'Card actions' })).toBeEmptyDOMElement();
    expect(ui.queryByText('SKIPPED')).toBeNull();
  }
  expect(playSound).toHaveBeenCalledWith('/sounds/play-card.wav');
  expect(document.getElementsByClassName(trail.flight)).toHaveLength(0);
  expect(playSound).not.toHaveBeenCalledWith('/sounds/draw-card.mp3');
});

it('keeps canceled and host-rejected plays silent', () => {
  const { host, guest, actor, playSeven } = setup(true);
  playSeven();
  fireEvent.click(actor.getByRole('button', { name: 'Cancel' }));
  expect(guest.getMap('actions').size).toBe(0);
  act(() => { guest.getMap('actions').set('2', { type: 'PLAY_CARD', cardId: 'seven', swapTargetId: 2 }); });
  sync(guest, host);
  sync(host, guest);
  expect(guest.getMap('actions').get('2')).toBeNull();
  expect(sendMessage).not.toHaveBeenCalled();
});

it.each(['opening', 'winning', 'disabled'])('sends no reaction for an %s seven', scenario => {
  const { host, guest, playSeven } = setup(scenario !== 'disabled');
  const state = host.getMap('gameState');
  const hands = host.getMap<Card[]>('dealtHands');
  act(() => {
    if (scenario === 'opening') state.set('discardPile', [{ id: 'opening', color: 'blue', symbol: '7' }]);
    if (scenario === 'winning') {
      hands.set('2', hands.get('2')!.slice(0, 1));
      state.set('playerCardCounts', { 1: 1, 2: 1, 3: 2 });
    }
  });
  sync(host, guest);
  if (scenario !== 'opening') {
    playSeven();
    sync(guest, host);
    sync(host, guest);
    expect(state.get('currentTurn')).toBe(scenario === 'winning' ? 2 : 3);
    expect(state.get('lastPlayedBy')).toBe(2);
  }
  expect(sendMessage).not.toHaveBeenCalled();
});

it('preserves chat drafts, focus, drawer and mute; reactions append and expire normally', () => {
  vi.useFakeTimers();
  const { target, actor, playSeven, confirm } = setup(true);
  fireEvent.click(target.getByRole('button', { name: 'Mute game sounds' }));
  const handle = target.getByLabelText('Open drawer');
  handle.setPointerCapture = vi.fn();
  fireEvent.pointerDown(handle);
  fireEvent.pointerUp(handle);
  const mobile = target.getByPlaceholderText('Chat in game...');
  const desktop = target.getByPlaceholderText('Type a chat message...');
  fireEvent.change(mobile, { target: { value: 'mobile draft' } });
  fireEvent.change(desktop, { target: { value: 'desktop draft' } });
  const input = actor.getByPlaceholderText('Type a chat message...');
  fireEvent.change(input, { target: { value: 'hello' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  playSeven();
  mobile.focus();
  confirm();
  expect(target.getByText('hello')).toAppearBefore(target.getByText('🔄'));
  expect(actor.getByText('🔄')).toBeVisible();
  expect(playSound.mock.calls.filter(([path]) => path === '/sounds/chat-pop.mp3')).toHaveLength(1);
  expect(target.getByLabelText('Close drawer')).toBeVisible();
  expect(mobile).toHaveValue('mobile draft');
  expect(mobile).toHaveFocus();
  expect(desktop).toHaveValue('desktop draft');
  act(() => vi.advanceTimersByTime(CHAT_MESSAGE_DURATION_MS + 100));
  expect(target.queryByText('🔄')).toBeNull();
  expect(target.queryByText('hello')).toBeNull();
  expect(actor.queryByText('🔄')).toBeNull();
});

it('preserves penalty reactions with Seven Swap enabled', () => {
  const { host, guest } = setup(true);
  act(() => recordOutcome(host.getMap('gameState'), { cause: 'draw2', count: 2, initiator: 1, recipient: 2 }));
  sync(host, guest);
  expect(sendMessage.mock.calls).toEqual([[1, '😈'], [2, '😭']]);
});
