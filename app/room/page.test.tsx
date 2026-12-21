import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const useRoomMock = vi.fn();
const gameStateOverrides = vi.fn();
const disconnectChat = vi.fn();

vi.mock('@/lib/websocket/ChatNetwork', () => ({
  ChatNetwork: class {
    connect = vi.fn();
    disconnect = disconnectChat;
  },
}));

vi.mock('@/hooks/useRoom', () => ({
  useRoom: (...args: unknown[]) => useRoomMock(...args),
}));

vi.mock('@/hooks/useGameState', () => ({
  useGameState: () => ({
    status: 'LOBBY',
    currentTurn: null,
    direction: 1,
    discardPile: [],
    playerCardCounts: {},
    turnOrder: [],
    lockedPlayers: [],
    orphanHands: [],
    winner: null,
    endType: null,
    scores: {},
    lastRoundPoints: 0,
    initGame: vi.fn(),
    ...gameStateOverrides(),
  }),
}));

vi.mock('@/hooks/useGameSettings', () => ({
  useGameSettings: () => ({
    settings: { startingHandSize: 7, scoreLimit: null },
  }),
}));

vi.mock('@/hooks/usePlayerHand', () => ({
  usePlayerHand: () => ({ hand: [] }),
}));

vi.mock('@/hooks/useGameEngine', () => ({
  useGameEngine: () => ({
    initializeGame: vi.fn(),
    initializeRound: vi.fn(),
    deckRef: { current: [] },
  }),
}));

vi.mock('@/hooks/useSessionResilience', () => ({
  useSessionResilience: () => ({ continueWithout: vi.fn() }),
}));

vi.mock('@/hooks/useGamePlay', () => ({
  useGamePlay: () => ({ submitAction: vi.fn(), canPlayCard: vi.fn(() => false) }),
}));

vi.mock('@/hooks/useGameAudioFeedback', () => ({
  useGameAudioFeedback: () => undefined,
}));

vi.mock('@/components/providers/GameProvider', () => ({
  GameProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import RoomPage from './page';

const roomPage = () => (
  <MemoryRouter initialEntries={['/room/test-room']}>
    <Routes>
      <Route path="/room/:id" element={<RoomPage />} />
    </Routes>
  </MemoryRouter>
);

const room = {
  players: [],
  isSynced: true,
  updateMyState: vi.fn(),
  myClientId: 10,
  amIHost: false,
  hostId: undefined,
  isHostConnected: null,
  isGameFull: false,
};

describe('room page', () => {
  afterEach(() => {
    gameStateOverrides.mockReset();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    disconnectChat.mockClear();
    HTMLDialogElement.prototype.showModal = vi.fn(function showModal(this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function close(this: HTMLDialogElement) {
      this.open = false;
    });

    useRoomMock.mockReturnValue(room);
  });

  it('shows join modal while host identity is unresolved', () => {
    render(roomPage());

    expect(screen.getByText(/join the game/i)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Basic settings' })).toBeNull();
    expect(screen.queryByText(/host disconnected/i)).not.toBeInTheDocument();
  });

  it('follows the restored direction independently of changes to the active player', () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const players = [{ clientId: 10, name: 'Alex' }, { clientId: 20, name: 'Sam' }];
    useRoomMock.mockReturnValue({ ...room, players });
    const round = {
      status: 'PLAYING', lockedPlayers: players, turnOrder: [10, 20],
      currentTurn: 20, direction: -1, discardPile: [{ id: 'one', symbol: '1', color: 'red' }],
    };
    gameStateOverrides.mockReturnValue(round);
    const view = render(roomPage());
    const indicator = screen.getByText('PLAY DIRECTION');
    expect(screen.getByRole('group', { name: 'Basic settings' })).toHaveTextContent('Single Round');
    expect(indicator).toHaveTextContent('PLAY DIRECTION: counterclockwise');

    const reversed = { ...round, direction: 1, discardPile: [{ id: 'rev', symbol: 'reverse', color: 'red' }] };
    gameStateOverrides.mockReturnValue(reversed);
    view.rerender(roomPage());
    expect(indicator).toHaveTextContent('PLAY DIRECTION: clockwise');

    gameStateOverrides.mockReturnValue({ ...reversed, currentTurn: 10 });
    view.rerender(roomPage());
    expect(screen.getByText('Your Turn!')).toBeVisible();
    expect(indicator).toHaveTextContent('PLAY DIRECTION: clockwise');
  });

  it('keeps chat connected for joined players during WebRTC recovery', () => {
    const view = render(roomPage());
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Alex' } });
    fireEvent.click(screen.getByText('Join Lobby'));
    useRoomMock.mockReturnValue({ ...room, isSynced: false });
    view.rerender(roomPage());
    expect(disconnectChat).not.toHaveBeenCalled();
    view.unmount();
    expect(disconnectChat).toHaveBeenCalledOnce();
  });

  it('shows host disconnect modal when host is confirmed disconnected', () => {
    useRoomMock.mockReturnValue({ ...room, hostId: 42, isHostConnected: false });

    render(roomPage());

    const hostHeading = screen.getByText(/host disconnected/i);
    const joinHeading = screen.getByText(/join the game/i);

    expect(hostHeading).toBeInTheDocument();
    expect(hostHeading.closest('dialog')).toHaveAttribute('open');
    expect(joinHeading.closest('dialog')).not.toHaveAttribute('open');
  });
});
