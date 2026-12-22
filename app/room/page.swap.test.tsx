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
  vi.restoreAllMocks();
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

const zero: Card = { id: 'zero', symbol: '0', color: 'red' };

const setup = (sevenSwap: boolean | undefined, zeroSwap?: boolean, zeroPlayer?: number, direction = 1) => {
  const host = new Y.Doc();
  const guest = new Y.Doc();
  const state = host.getMap('gameState');
  const hands = host.getMap<Card[]>('dealtHands');
  if (sevenSwap !== undefined) host.getMap('gameSettings').set('sevenSwap', sevenSwap);
  if (zeroSwap !== undefined) host.getMap('gameSettings').set('zeroSwap', zeroSwap);
  state.set('status', 'PLAYING');
  state.set('turnOrder', [1, 2, 3]);
  state.set('lockedPlayers', players);
  state.set('currentTurn', zeroPlayer ?? 2);
  state.set('direction', direction);
  state.set('discardPile', [{ id: 'top', symbol: '5', color: 'red' }]);
  hands.set('1', [{ id: 'two', symbol: '2', color: 'green' }]);
  hands.set('2', [
    { id: 'seven', symbol: '7', color: 'red' }, { id: 'blue', symbol: '3', color: 'blue' },
    { id: 'yellow', symbol: '4', color: 'yellow' },
  ]);
  hands.set('3', [{ id: '8', symbol: '8', color: 'green' }, { id: '9', symbol: '9', color: 'green' }]);
  if (zeroPlayer) {
    const key = String(zeroPlayer);
    hands.set(key, [zero, ...hands.get(key)!]);
  }
  state.set('playerCardCounts', Object.fromEntries(players.map(({ clientId }) => [clientId, hands.get(String(clientId))!.length])));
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

const setupZero = (enabled: boolean | undefined, currentTurn = 2, direction = 1) => {
  const { host, guest, target, actor } = setup(true, enabled, currentTurn, direction);
  const state = host.getMap('gameState');
  const hands = host.getMap<Card[]>('dealtHands');
  const peer = new Y.Doc();
  sync(host, peer);
  const views = [target, actor, mount(peer, 3)];
  const docs = [host, guest, peer];
  const play = () => {
    fireEvent.click(views[currentTurn - 1].getByRole('button', { name: 'red 0 card' }));
    if (currentTurn !== 1) sync(docs[currentTurn - 1], host);
    sync(host, guest);
    sync(host, peer);
  };
  return { views, docs, state, hands, play };
};

it.each([[1, 1], [2, -1]])('synchronizes a zero from player %i in direction %i', (actor, direction) => {
  vi.useFakeTimers();
  const { docs, views, play } = setupZero(true, actor, direction);
  const submitted = vi.fn();
  const actions = docs[actor - 1].getMap('actions');
  const set = actions.set.bind(actions);
  vi.spyOn(actions, 'set').mockImplementation((key, value) => {
    if (value) submitted(value);
    return set(key, value);
  });
  expect(sendMessage).not.toHaveBeenCalled();
  play();
  expect(submitted).toHaveBeenCalledExactlyOnceWith({ type: 'PLAY_CARD', cardId: 'zero' });
  const recipients = direction === 1 ? [2, 3, 1] : [3, 1, 2];
  const counts = direction === 1 ? [2, 1, 3] : [3, 2, 1];
  const cards = ['green 2 card', 'red 7 card', 'green 8 card'];
  const messages = recipients.map(id => `🫴➡️Player ${id}`);
  expect(sendMessage.mock.calls).toEqual(messages.map((text, i) => [i + 1, text]));
  views.forEach((ui, i) => {
    const opponents = within(ui.getByRole('region', { name: 'Opponents' }));
    expect(ui.getByRole('button', { name: cards[recipients.indexOf(i + 1)] })).toBeVisible();
    expect(opponents.getAllByAltText('Card back')).toHaveLength(6 - counts[i]);
    expect(opponents.queryAllByText('UNO!')).toHaveLength(counts[i] === 1 ? 0 : 1);
    expect(ui.getByText(messages[i])).toBeVisible();
    expect(ui.getByRole('status', { name: 'Card actions' })).toHaveTextContent(`You passed your hand to Player ${recipients[i]}.`);
    messages.forEach((text, j) => expect(opponents.queryAllByText(text)).toHaveLength(i === j ? 0 : 1));
    expect(ui.queryByText('SKIPPED')).toBeNull();
    expect(docs[i].getMap('dealtHands').toJSON()).toEqual(docs[0].getMap('dealtHands').toJSON());
    expect(docs[i].getMap('gameState').toJSON()).toMatchObject({
      currentTurn: recipients[actor - 1], lastPlayedBy: actor,
      playerCardCounts: { 1: counts[0], 2: counts[1], 3: counts[2] },
    });
  });
  expect(views[recipients[actor - 1] - 1].getByText('Your Turn!')).toBeVisible();
  expect(document.getElementsByClassName(trail.flight)).toHaveLength(0);
  expect(playSound).not.toHaveBeenCalledWith('/sounds/draw-card.mp3');
  act(() => vi.advanceTimersByTime(2000));
  views.forEach((ui, i) => {
    expect(ui.queryByText(messages[i])).toBeNull();
    expect(ui.getAllByText(/^🫴➡️/)).toHaveLength(2);
  });
  act(() => vi.advanceTimersByTime(CHAT_MESSAGE_DURATION_MS - 2000 + 100));
  views.forEach(ui => expect(ui.queryByText(/^🫴➡️/)).toBeNull());
});

it.each([false, true])('reveals the rotated hand in a batch with an earlier penalty (later penalty: %s)', laterPenalty => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 120));
  const { views, docs, state, hands } = setupZero(true, 3);
  const [host, guest] = docs;
  const red = (id: string, symbol: Card['symbol']): Card => ({ id, color: 'red', symbol });
  act(() => {
    hands.set('1', [red('first', 'draw2'), ...hands.get('1')!]);
    hands.set('3', [zero, red('second', 'draw2'), red('keep', '6')]);
    state.set('playerCardCounts', { 1: 2, 2: 3, 3: 3 });
    // Recycle four discards so both penalties can be dealt from the host's empty deck.
    state.set('discardPile', [red('a', '1'), red('b', '2'), red('c', '3'), red('d', '4')]);
    state.set('currentTurn', 1);
  });
  sync(host, guest);
  const play = (id: number, cardId: string) => act(() => {
    host.getMap('actions').set(String(id), { type: 'PLAY_CARD', cardId });
  });
  play(1, 'first');
  play(3, 'zero');
  if (laterPenalty) play(1, 'second');
  sync(host, guest);

  const ui = views[1];
  expect(ui.getByText('🫴➡️Player 3')).toBeVisible();
  expect(ui.getByText('SKIPPED')).toBeVisible();
  expect(ui.getByRole('button', { name: 'green 2 card' })).not.toHaveClass('invisible');
  const reserved = () => ui.getAllByRole('button', { name: / card$/ }).filter(button => button.classList.contains('invisible'));
  expect(reserved()).toHaveLength(laterPenalty ? 2 : 0);
  act(() => vi.advanceTimersByTime(1000));
  expect(reserved()).toHaveLength(laterPenalty ? 1 : 0);
  act(() => vi.advanceTimersByTime(60));
  expect(reserved()).toHaveLength(0);
});

it.each([false, undefined])('keeps ordinary zero play across three peers with zeroSwap %s', enabled => {
  const { views, docs, play } = setupZero(enabled);
  play();
  docs.forEach((doc, i) => {
    expect(doc.getMap('gameState').toJSON()).toMatchObject({
      currentTurn: 3, lastPlayedBy: 2, playerCardCounts: { 1: 1, 2: 3, 3: 2 },
    });
    expect(views[i].getByRole('button', { name: ['green 2 card', 'red 7 card', 'green 8 card'][i] })).toBeVisible();
    expect(views[i].queryByText(/^🫴➡️/)).toBeNull();
    expect(views[i].queryByRole('button', { name: 'Zero Swap' })).toBeNull();
  });
  expect(sendMessage).not.toHaveBeenCalled();
});

it.each(['rejected', 'opening', 'winning'])('keeps an %s zero silent', scenario => {
  const { views, docs, hands, state, play } = setupZero(true);
  act(() => {
    if (scenario === 'opening') state.set('discardPile', [{ ...zero, id: 'opening' }]);
    if (scenario === 'rejected') state.set('currentTurn', 3);
    if (scenario === 'winning') {
      hands.set('2', [zero]);
      state.set('playerCardCounts', { 1: 1, 2: 1, 3: 2 });
    }
  });
  if (scenario === 'winning') sync(docs[0], docs[1]);
  if (scenario === 'opening') {
    sync(docs[0], docs[1]);
    sync(docs[0], docs[2]);
  } else {
    play();
    expect(state.get('status')).toBe(scenario === 'winning' ? 'ENDED' : 'PLAYING');
  }
  expect(sendMessage).not.toHaveBeenCalled();
  views.forEach(ui => expect(ui.queryByText(/^🫴➡️/)).toBeNull());
});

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

it.each(['seven', 'zero'])('preserves drafts, focus, drawer, mute and expiry for a %s', symbol => {
  vi.useFakeTimers();
  const game = symbol === 'zero' ? setupZero(true) : setup(true);
  const [target, actor] = 'views' in game ? game.views : [game.target, game.actor];
  const reaction = symbol === 'zero' ? '🫴➡️Player 3' : '🔄';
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
  mobile.focus();
  if ('play' in game) game.play();
  else {
    game.playSeven();
    game.confirm();
  }
  expect(target.getByText('hello')).toAppearBefore(target.getByText(reaction));
  expect(actor.getByText(symbol === 'zero' ? '🫴➡️Player 2' : '🔄')).toBeVisible();
  expect(playSound.mock.calls.filter(([path]) => path === '/sounds/chat-pop.mp3')).toHaveLength(symbol === 'zero' ? 5 : 1);
  expect(target.getByLabelText('Close drawer')).toBeVisible();
  expect(mobile).toHaveValue('mobile draft');
  expect(mobile).toHaveFocus();
  expect(desktop).toHaveValue('desktop draft');
  act(() => vi.advanceTimersByTime(CHAT_MESSAGE_DURATION_MS + 100));
  expect(target.queryByText(reaction)).toBeNull();
  expect(target.queryByText('hello')).toBeNull();
  expect(actor.queryByText(reaction)).toBeNull();
});

it.each([true, false, undefined])('preserves penalty reactions with Seven Swap enabled and zeroSwap %s', enabled => {
  const { host, guest } = setup(true, enabled);
  act(() => recordOutcome(host.getMap('gameState'), { cause: 'draw2', count: 2, initiator: 1, recipient: 2 }));
  sync(host, guest);
  expect(sendMessage.mock.calls).toEqual([[1, '😈'], [2, '😭']]);
});
