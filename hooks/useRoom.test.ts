import { renderHook, act, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { useRoom } from './useRoom';
import { useGameEngine } from '@/hooks/useGameEngine';
import { useGameState } from '@/hooks/useGameState';
import { useDrawFeedback } from '@/hooks/useDrawFeedback';
import { useSwapReactions } from '@/hooks/useSwapReactions';
import { useChatNetwork } from '@/hooks/useChatNetwork';
import { readOutcomes, recordOutcome } from '@/lib/game/drawOutcomes';
import { observeDrawRecovery } from '@/lib/game/drawRecovery';
import { readSwapOutcomes, recordSwapOutcome } from '@/lib/game/swapOutcomes';

const chat = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  sendMessage: vi.fn(),
}));

vi.mock('@/lib/websocket/ChatNetwork', () => ({
  ChatNetwork: class {
    connect = chat.connect;
    disconnect = chat.disconnect;
    sendMessage = chat.sendMessage;
  },
}));

type AwarenessState = {
  user?: Record<string, unknown>;
  roomLinks?: { peerId: string; neighbors: string[] };
};

class MockAwareness {
  clientID = 100;
  private states = new Map<number, AwarenessState>([[100, { user: { name: 'Me' } }]]);
  private changeListeners = new Set<() => void>();

  getStates = (): Map<number, AwarenessState> => this.states;

  setLocalStateField = (field: string, value: unknown): void => {
    const current = this.states.get(this.clientID) || {};
    this.states.set(this.clientID, {
      ...current,
      [field]: value,
    });
    this.emitChange();
  };

  on = (event: string, listener: () => void): void => {
    if (event === 'change') {
      this.changeListeners.add(listener);
    }
  };

  off = (event: string, listener: () => void): void => {
    if (event === 'change') {
      this.changeListeners.delete(listener);
    }
  };

  setPeerState = (clientId: number, state: AwarenessState | null): void => {
    if (state === null) {
      this.states.delete(clientId);
    } else {
      this.states.set(clientId, state);
    }
    this.emitChange();
  };

  private emitChange = (): void => {
    this.changeListeners.forEach((listener) => listener());
  };
}

class MockWebrtcProvider {
  awareness = new MockAwareness();
  room = {
    peerId: 'me',
    bcConns: new Set<string>(),
    webrtcConns: new Map<string, { connected: boolean; peer?: { once: (event: string, cb: () => void) => void } }>(),
  };
  private listeners = new Map<string, Set<(payload: unknown) => void>>();

  on = (event: string, listener: (payload: unknown) => void): void => {
    const set = this.listeners.get(event) || new Set();
    set.add(listener);
    this.listeners.set(event, set);
  };

  off = (event: string, listener: (payload: unknown) => void): void => {
    this.listeners.get(event)?.delete(listener);
  };

  disconnect = (): void => {};

  destroy = (): void => {};

  emit = (event: string, payload: unknown): void => {
    this.listeners.get(event)?.forEach((listener) => listener(payload));
  };
}

let lastProvider: MockWebrtcProvider | null = null;
let mockDoc: Y.Doc;

vi.mock('y-webrtc', () => ({
  WebrtcProvider: class {
    awareness;
    room;
    private provider: MockWebrtcProvider;

    constructor() {
      this.provider = new MockWebrtcProvider();
      this.awareness = this.provider.awareness;
      this.room = this.provider.room;
      lastProvider = this.provider;
    }

    on = (event: string, listener: (payload: unknown) => void): void => {
      this.provider.on(event, listener);
    };

    off = (event: string, listener: (payload: unknown) => void): void => {
      this.provider.off(event, listener);
    };

    disconnect = (): void => {
      this.provider.disconnect();
    };

    destroy = (): void => {
      this.provider.destroy();
    };
  },
}));

vi.mock('@/components/providers/GameProvider', () => ({
  useGame: () => ({ doc: mockDoc }),
}));

describe('live feedback during WebRTC reconnection', () => {
  let host: Y.Doc;
  let state: Y.Map<unknown>;
  let hostRecovery: ReturnType<typeof observeDrawRecovery> | undefined;
  const penalty = () => recordOutcome(state, { cause: 'wild-draw4', count: 4, initiator: 42, recipient: 100 });
  const send = (from: Y.Doc, to: Y.Doc) => {
    Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)), lastProvider!.room);
  };
  const sync = () => {
    send(mockDoc, host);
    send(host, mockDoc);
  };

  const mount = () => {
    const view = renderHook(() => {
      const { isSynced, restoredOutcomes, restoredSwaps, myClientId, players } = useRoom('test-room');
      const { status, drawOutcomes, swapOutcomes } = useGameState();
      // These are joined players; WebRTC recovery leaves their chat socket open.
      const { sendMessage } = useChatNetwork('test-room', myClientId, true, players);
      const feedback = useDrawFeedback({
        roomId: 'test-room', status, history: drawOutcomes, restoredOutcomes, synced: isSynced, myClientId, sendMessage,
      });
      useSwapReactions({
        roomId: 'test-room', status, history: swapOutcomes, restoredSwaps, synced: isSynced,
        myClientId, sendMessage, sevenSwap: true, zeroSwap: true,
      });
      return { isSynced, feedback, restoredSwaps, swapOutcomes };
    });
    act(() => {
      sync();
      lastProvider!.emit('synced', { synced: true });
    });
    return view;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockDoc = new Y.Doc();
    host = new Y.Doc();
    state = host.getMap('gameState');
    state.set('hostId', 42);
    state.set('status', 'PLAYING');
    state.set('lockedPlayers', [42, 100, 200].map(clientId => ({ clientId, name: `P${clientId}` })));
    state.set('drawOutcomes', []);
    hostRecovery = observeDrawRecovery(host, 42, vi.fn());
  });

  afterEach(() => {
    hostRecovery?.destroy();
    host.destroy();
  });

  it.each(['webrtc', 'broadcast'])('keeps chat and live penalties on a remaining %s link', transport => {
    const { result } = mount();
    const provider = lastProvider!;
    act(() => {
      provider.awareness.setPeerState(42, { roomLinks: { peerId: 'host', neighbors: ['me'] } });
      if (transport === 'webrtc') provider.room.webrtcConns.set('host', { connected: true });
      else provider.room.bcConns.add('host');
      provider.emit('peers', {
        added: [], removed: ['other'], webrtcPeers: transport === 'webrtc' ? ['host'] : [],
        bcPeers: transport === 'broadcast' ? ['host'] : [],
      });
      provider.emit('synced', { synced: false });
    });
    expect(result.current.isSynced).toBe(true);
    expect(chat.disconnect).not.toHaveBeenCalled();
    act(() => { penalty(); sync(); });
    expect(result.current.feedback).toHaveLength(1);
    act(() => provider.emit('synced', { synced: true }));
    expect(result.current.feedback).toHaveLength(1);
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
    expect(chat.connect).toHaveBeenCalledTimes(1);
  });

  it('keeps feedback live when a local tab still relays host updates', () => {
    const { result } = mount();
    const provider = lastProvider!;
    const relay = new Y.Doc();
    send(host, relay);
    act(() => {
      provider.awareness.setPeerState(42, { roomLinks: { peerId: 'host', neighbors: ['tab'] } });
      provider.awareness.setPeerState(200, { roomLinks: { peerId: 'tab', neighbors: ['me', 'host'] } });
      provider.room.bcConns.add('tab');
      provider.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: ['tab'] });
      penalty();
      send(host, relay);
      send(relay, mockDoc);
    });
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual(readOutcomes(state));
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
    relay.destroy();
  });

  it('advertises a WebRTC route to other tabs only after the data channel opens', () => {
    mount();
    const provider = lastProvider!;
    const once = vi.fn<(event: string, listener: () => void) => void>();
    const connection = { connected: false, peer: { once } };
    const neighbors = () => provider.awareness.getStates().get(100)?.roomLinks?.neighbors;
    act(() => {
      provider.room.bcConns.add('tab');
      provider.room.webrtcConns.set('host', connection);
      provider.emit('peers', { added: ['host'], removed: [], webrtcPeers: ['host'], bcPeers: ['tab'] });
    });
    expect(neighbors()).toEqual(['tab']);
    expect(once).toHaveBeenCalledWith('connect', expect.any(Function));
    act(() => {
      connection.connected = true;
      once.mock.calls[0][1]();
    });
    expect(neighbors()).toEqual(['tab', 'host']);
    act(() => {
      provider.room.webrtcConns.delete('host');
      provider.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: ['tab'] });
    });
    expect(neighbors()).toEqual(['tab']);
  });

  it('waits for host confirmation when two tabs lose their last route to the host', () => {
    const { result } = mount();
    const provider = lastProvider!;
    const tab = new Y.Doc();
    send(host, tab);
    const setTabLinks = (neighbors: string[]) => {
      provider.awareness.setPeerState(200, { roomLinks: { peerId: 'tab', neighbors } });
    };
    act(() => {
      provider.awareness.setPeerState(42, { roomLinks: { peerId: 'host', neighbors: ['me', 'tab'] } });
      setTabLinks(['me', 'host']);
      provider.room.bcConns.add('tab');
      provider.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: ['tab'] });
    });
    expect(result.current.isSynced).toBe(true);
    act(() => {
      // Only the other tab sees the final transport close. Local presence persists.
      setTabLinks(['me']);
      provider.emit('synced', { synced: true });
      send(mockDoc, tab);
      penalty();
    });
    expect(result.current.isSynced).toBe(false);
    act(() => {
      setTabLinks(['me', 'host']);
      send(host, tab);
      send(tab, mockDoc);
    });
    expect(result.current.isSynced).toBe(false);
    expect(result.current.feedback).toEqual([]);
    act(() => {
      send(tab, host);
      send(host, tab);
      send(tab, mockDoc);
    });
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
    expect(chat.sendMessage).not.toHaveBeenCalled();
    act(() => { penalty(); sync(); });
    expect(result.current.feedback).toEqual(readOutcomes(state).slice(-1));
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
    tab.destroy();
  });

  it('ignores an optimistic synced event and restores a missed penalty without feedback', () => {
    const { result } = mount();
    const provider = lastProvider!;
    act(() => {
      provider.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] });
      provider.emit('synced', { synced: true });
      mockDoc.getMap('actions').set('100', null);
    });
    expect(result.current.isSynced).toBe(false);
    penalty();
    act(sync);
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
    expect(chat.sendMessage).not.toHaveBeenCalled();
    act(() => { penalty(); sync(); });
    expect(result.current.feedback).toHaveLength(1);
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
  });

  it('waits for the host when two outdated guests reconnect to each other first', () => {
    const { result } = mount();
    const other = new Y.Doc();
    send(host, other);
    const restored = vi.fn();
    const otherRecovery = observeDrawRecovery(other, 200, restored);
    const provider = lastProvider!;
    act(() => {
      provider.emit('peers', { added: [], removed: ['host', 'other'], webrtcPeers: [], bcPeers: [] });
      otherRecovery.begin();
      penalty();
      send(other, mockDoc);
      send(mockDoc, other);
      provider.emit('synced', { synced: true });
    });
    expect(result.current.isSynced).toBe(false);
    expect(restored).not.toHaveBeenCalled();

    // Only the second guest has a direct route back to the host.
    act(() => {
      send(other, host);
      send(host, other);
      send(other, mockDoc);
    });
    expect(restored).toHaveBeenCalledWith(readOutcomes(state), []);
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
    expect(chat.sendMessage).not.toHaveBeenCalled();
    act(() => { penalty(); sync(); });
    expect(result.current.feedback).toEqual(readOutcomes(state).slice(-1));
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
    otherRecovery.destroy();
    other.destroy();
  });

  it('rejects a delayed confirmation from an earlier interruption', () => {
    const { result } = mount();
    const disconnect = () => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] });
    act(disconnect);
    send(mockDoc, host);
    act(disconnect);
    penalty();
    act(() => send(host, mockDoc));
    expect(result.current.isSynced).toBe(false);
    act(sync);
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it('lets a host resume from its own history when a guest reconnects', () => {
    state.set('hostId', 100);
    const { result } = mount();
    act(() => lastProvider!.emit('peers', { added: [], removed: ['guest'], webrtcPeers: [], bcPeers: [] }));
    expect(result.current.isSynced).toBe(false);
    act(() => send(host, mockDoc));
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
  });

  it('does not wait for a confirmation from a legacy host without draw outcomes', () => {
    hostRecovery?.destroy();
    hostRecovery = undefined;
    state.delete('drawOutcomes');
    const { result } = mount();
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    expect(result.current.isSynced).toBe(false);
    act(sync);
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual([]);
  });

  it.each([true, false])('recovers draws and swaps independently with a batched live swap (missed swap: %s)', missed => {
    const { result } = mount();
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    if (missed) recordSwapOutcome(state, 42, 100);
    penalty();
    send(mockDoc, host);
    recordSwapOutcome(state, 100, 42);
    penalty();
    act(() => send(host, mockDoc));
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual(readOutcomes(state).slice(-1));
    expect(result.current.restoredSwaps).toEqual(readSwapOutcomes(state).slice(0, -1));
    expect(result.current.swapOutcomes).toEqual(readSwapOutcomes(state));
    act(sync);
    expect(chat.sendMessage.mock.calls).toEqual([['😭'], ['🔄']]);
  });

  it('separates missed rotations from a live rotation batched with confirmation', () => {
    const { result } = mount();
    const transfers = [
      { giverId: 42, recipientId: 100, recipientName: 'Guest' },
      { giverId: 100, recipientId: 42, recipientName: 'Host' },
    ];
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    recordSwapOutcome(state, 42, transfers);
    recordSwapOutcome(state, 100, 42);
    const missed = readSwapOutcomes(state);
    send(mockDoc, host);
    recordSwapOutcome(state, 100, transfers);
    act(() => send(host, mockDoc));
    expect(result.current.restoredSwaps).toEqual(missed);
    expect(result.current.swapOutcomes).toEqual([...missed, {
      id: expect.any(String), kind: 'zero', initiator: 100, transfers,
    }]);
    act(sync);
    expect(chat.sendMessage).toHaveBeenCalledExactlyOnceWith('🫴➡️Host');
  });

  it('reacts only to the live swap when resume and recovery arrive together', () => {
    const { result } = mount();
    act(() => {
      state.set('status', 'PAUSED_WAITING_PLAYER');
      sync();
    });
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    state.set('status', 'PLAYING');
    recordSwapOutcome(state, 42, 100);
    send(mockDoc, host);
    recordSwapOutcome(state, 42, 100);
    act(() => send(host, mockDoc));

    expect(result.current.isSynced).toBe(true);
    expect(result.current.restoredSwaps).toEqual(readSwapOutcomes(state).slice(0, 1));
    expect(result.current.swapOutcomes).toHaveLength(2);
    expect(chat.sendMessage).toHaveBeenCalledExactlyOnceWith('🔄');
    act(sync);
    expect(chat.sendMessage).toHaveBeenCalledOnce();
  });

  it('baselines all swaps for a legacy confirmation missing the swap marker', () => {
    hostRecovery?.destroy();
    hostRecovery = undefined;
    const { result } = mount();
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    send(mockDoc, host);
    recordSwapOutcome(state, 42, 100);
    host.getMap('drawSyncConfirmations').set('100', {
      hostId: 42, requestId: host.getMap('drawSyncRequests').get('100'), lastOutcomeId: null,
    });
    act(() => send(host, mockDoc));
    expect(result.current.isSynced).toBe(true);
    expect(result.current.restoredSwaps).toEqual(readSwapOutcomes(state));
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it('preserves a live penalty delivered in the same Yjs update as the host confirmation', () => {
    const { result } = mount();
    act(() => lastProvider!.emit('peers', { added: [], removed: ['host'], webrtcPeers: [], bcPeers: [] }));
    penalty();
    send(mockDoc, host);
    penalty();
    act(() => send(host, mockDoc));
    expect(result.current.feedback).toEqual(readOutcomes(state).slice(-1));
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
  });

  it.each([true, false])('keeps the first live play batched with recovery (missed penalty: %s)', missed => {
    const { result } = mount();
    const provider = lastProvider!;
    act(() => {
      provider.room.webrtcConns.set('pending', { connected: false });
      provider.emit('peers', { added: [], removed: ['host'], webrtcPeers: ['pending'], bcPeers: [] });
      if (missed) penalty();
      sync();
      penalty();
      sync();
    });
    expect(result.current.isSynced).toBe(true);
    expect(result.current.feedback).toEqual(readOutcomes(state).slice(-1));
    expect(chat.sendMessage.mock.calls).toEqual([['😭']]);
  });
});

describe('useRoom host bootstrap behavior', () => {
  beforeEach(() => {
    vi.useRealTimers();
    mockDoc = new Y.Doc();
    mockDoc.getMap('gameState').clear();
    sessionStorage.clear();
    lastProvider = null;
  });

  it('checks live swap target presence before React renders a roster change', () => {
    const state = mockDoc.getMap('gameState');
    const hands = mockDoc.getMap('dealtHands');
    const actions = mockDoc.getMap('actions');
    state.set('hostId', 100);
    state.set('status', 'PLAYING');
    state.set('currentTurn', 100);
    state.set('turnOrder', [100, 42]);
    state.set('lockedPlayers', [{ clientId: 100, name: 'Me' }, { clientId: 42, name: 'Guest' }]);
    state.set('discardPile', [{ id: 'top', symbol: '5', color: 'red' }]);
    state.set('playerCardCounts', { 100: 2, 42: 1 });
    hands.set('100', [{ id: 'seven', symbol: '7', color: 'red' }, { id: 'two', symbol: '2', color: 'blue' }]);
    hands.set('42', [{ id: 'three', symbol: '3', color: 'yellow' }]);
    const { result } = renderHook(() => {
      const { players, myClientId, amIHost, isPlayerConnected } = useRoom('test-room');
      useGameEngine({
        players, myClientId, isHost: amIHost, isPlayerConnected, startingHandSize: 2, scoreLimit: null, sevenSwap: true,
      });
      return players;
    });
    const { awareness } = lastProvider!;
    const guest = { user: { name: 'Guest' } };
    const play = { type: 'PLAY_CARD', cardId: 'seven', swapTargetId: 42 };
    act(() => awareness.setPeerState(42, guest));
    expect(result.current).toHaveLength(2);
    const before = [state.toJSON(), hands.toJSON()];
    act(() => {
      awareness.setPeerState(42, null);
      actions.set('100', play);
    });
    expect(result.current).toHaveLength(1);
    expect(actions.get('100')).toBeNull();
    expect([state.toJSON(), hands.toJSON()]).toEqual(before);

    act(() => {
      awareness.setPeerState(42, guest);
      actions.set('100', play);
    });
    expect(readSwapOutcomes(state)).toMatchObject([{ initiator: 100, target: 42 }]);
  });

  it('keeps host connection unresolved when host identity is unknown', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    expect(result.current.hostId).toBeUndefined();
    expect(result.current.isHostConnected).toBeNull();
  });

  it('marks host as connected when known host is present in awareness', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    act(() => {
      lastProvider?.awareness.setPeerState(42, { user: { name: 'Host' } });
      mockDoc.getMap('gameState').set('hostId', 42);
    });

    await waitFor(() => {
      expect(result.current.hostId).toBe(42);
      expect(result.current.isHostConnected).toBe(true);
    });
  });

  it('marks host as disconnected when known host is absent from awareness', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    act(() => {
      mockDoc.getMap('gameState').set('hostId', 42);
      lastProvider?.awareness.setPeerState(42, null);
    });

    await waitFor(() => {
      expect(result.current.hostId).toBe(42);
      expect(result.current.isHostConnected).toBe(false);
    });
  });

  it('keeps disconnected state when host identity becomes unknown again', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    act(() => {
      mockDoc.getMap('gameState').set('hostId', 42);
      lastProvider?.awareness.setPeerState(42, null);
    });

    await waitFor(() => {
      expect(result.current.isHostConnected).toBe(false);
    });

    act(() => {
      mockDoc.getMap('gameState').delete('hostId');
    });

    await waitFor(() => {
      expect(result.current.hostId).toBeUndefined();
      expect(result.current.isHostConnected).toBe(false);
    });
  });

  it('marks host as disconnected when host is unresolved for 3 seconds', async () => {
    vi.useFakeTimers();

    const { result } = renderHook(() => useRoom('test-room'));

    expect(lastProvider).not.toBeNull();

    expect(result.current.hostId).toBeUndefined();
    expect(result.current.isHostConnected).toBeNull();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current.isHostConnected).toBe(false);
  });

  it('uses playerOrder in join order instead of alphabetical sorting', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Charlie' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Adam' } });
    });

    await waitFor(() => {
      expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);
    });

    expect(gameState.get('playerOrder')).toEqual([100, 200, 150]);
  });

  it('preserves player position when an existing player awareness updates', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [100, 200, 150]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    await waitFor(() => {
      expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);
    });

    act(() => {
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bobby' } });
    });

    await waitFor(() => {
      expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);
    });
  });

  it('reorders players through host-only reorderPlayers callback', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [100, 200, 150]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    await waitFor(() => {
      expect(result.current.players.length).toBe(3);
    });

    act(() => {
      result.current.reorderPlayers([150, 100, 200]);
    });

    expect(gameState.get('playerOrder')).toEqual([150, 100, 200]);
  });

  it('randomizes playerOrder through host-only randomizePlayers callback', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [100, 200, 150]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    await waitFor(() => {
      expect(result.current.players.length).toBe(3);
    });

    const randomSpy = vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    act(() => {
      result.current.randomizePlayers();
    });

    expect(gameState.get('playerOrder')).toEqual([200, 150, 100]);

    randomSpy.mockRestore();
  });

  it('randomizePlayers restores missing players before shuffling', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [200]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    await waitFor(() => {
      expect(result.current.players.length).toBe(3);
    });

    const randomSpy = vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    act(() => {
      result.current.randomizePlayers();
    });

    expect(gameState.get('playerOrder')).toEqual([100, 150, 200]);
    randomSpy.mockRestore();
  });

  it('keeps host-defined order stable through transient awareness disconnect', async () => {
    const { result } = renderHook(() => useRoom('test-room'));

    await waitFor(() => {
      expect(lastProvider).not.toBeNull();
    });

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [100, 200, 150]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    await waitFor(() => {
      expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);
    });

    act(() => {
      lastProvider?.awareness.setPeerState(200, null);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
    });

    await waitFor(() => {
      expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);
    });

    expect(gameState.get('playerOrder')).toEqual([100, 200, 150]);
  });

  it('removes departed players from playerOrder after grace period', async () => {
    vi.useFakeTimers();

    const { result } = renderHook(() => useRoom('test-room'));

    expect(lastProvider).not.toBeNull();

    const gameState = mockDoc.getMap('gameState');

    act(() => {
      gameState.set('hostId', 100);
      gameState.set('playerOrder', [100, 200, 150]);
      lastProvider?.awareness.setPeerState(200, { user: { name: 'Bob' } });
      lastProvider?.awareness.setPeerState(150, { user: { name: 'Carol' } });
    });

    expect(result.current.players.map((player) => player.clientId)).toEqual([100, 200, 150]);

    act(() => {
      lastProvider?.awareness.setPeerState(200, null);
      vi.advanceTimersByTime(5000);
    });

    expect(gameState.get('playerOrder')).toEqual([100, 150]);
  });
});
