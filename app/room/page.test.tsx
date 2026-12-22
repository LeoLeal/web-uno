import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  <MemoryRouter initialEntries={['/room/happy-lions-42']}>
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

  describe('room invitation', () => {
    const originalUrl = window.location.href;
    const roomButton = () => screen.getByRole('button', { name: /^Room:/ });
    const writeText = vi.fn().mockResolvedValue(undefined);

    beforeEach(() => {
      writeText.mockClear();
      window.history.replaceState(null, '', '/room/happy-lions-42?invite=1#lobby');
    });

    afterEach(() => {
      window.history.replaceState(null, '', originalUrl);
    });

    it.each([
      { support: 'supported', share: vi.fn(), canShare: () => true, action: 'share' },
      { support: 'missing canShare', share: vi.fn(), canShare: undefined, action: 'share' },
      { support: 'missing share', share: undefined, canShare: undefined, action: 'copy' },
      { support: 'unsupported invitation', share: vi.fn(), canShare: () => false, action: 'copy' },
    ])('shows the formatted room and $action hint ($support)', ({ share, canShare, action }) => {
      vi.stubGlobal('navigator', { share, canShare });
      render(roomPage());

      expect(screen.getByRole('button', {
        name: `Room: Happy Lions [42] (Click to ${action} URL)`,
      })).toBeVisible();
    });

    it.each([
      { input: 'pointer', hasCanShare: true },
      { input: 'pointer', hasCanShare: false },
      { input: 'keyboard', hasCanShare: true },
      { input: 'keyboard', hasCanShare: false },
    ])('shares the current invitation by $input (canShare: $hasCanShare)', async ({ input, hasCanShare }) => {
      const share = vi.fn().mockResolvedValue(undefined);
      const canShare = hasCanShare ? vi.fn(() => true) : undefined;
      vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } });
      render(roomPage());
      window.history.replaceState(null, '', '?invite=2#updated');

      if (input === 'keyboard') {
        roomButton().focus();
        await userEvent.keyboard('{Enter}');
      } else {
        await userEvent.click(roomButton());
      }

      const invitation = { title: 'P2P Uno', text: 'Join my Uno game!', url: window.location.href };
      if (canShare) expect(canShare).toHaveBeenCalledWith(invitation);
      expect(share).toHaveBeenCalledExactlyOnceWith(invitation);
      expect(writeText).not.toHaveBeenCalled();
    });

    it.each([
      { reason: 'share is missing', share: undefined, canShare: undefined },
      { reason: 'canShare returns false', share: vi.fn(), canShare: () => false },
    ])('copies only the URL when $reason', async ({ share, canShare }) => {
      vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } });
      render(roomPage());

      await userEvent.click(roomButton());

      expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href);
      if (share) expect(share).not.toHaveBeenCalled();
    });

    it('leaves the clipboard untouched and shows no error after cancellation', async () => {
      const share = vi.fn().mockRejectedValue(new DOMException('Canceled', 'AbortError'));
      vi.stubGlobal('navigator', { share, clipboard: { writeText } });
      render(roomPage());

      await userEvent.click(roomButton());

      expect(share).toHaveBeenCalledOnce();
      expect(writeText).not.toHaveBeenCalled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(/address bar/i)).not.toBeInTheDocument();
    });

    it('copies only the URL from activation when sharing fails', async () => {
      const url = window.location.href;
      const share = vi.fn(async () => {
        window.history.replaceState(null, '', '#later');
        throw new DOMException('Blocked', 'NotAllowedError');
      });
      vi.stubGlobal('navigator', { share, clipboard: { writeText } });
      render(roomPage());

      await userEvent.click(roomButton());

      expect(share).toHaveBeenCalledOnce();
      expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
    });

    it.each(['missing', 'blocked'])('shows manual copy help when clipboard access is %s and clears it on retry', async (access) => {
      const clipboard = { writeText };
      if (access === 'blocked') writeText.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
      vi.stubGlobal('navigator', { clipboard: access === 'missing' ? undefined : clipboard });
      render(roomPage());

      await userEvent.click(roomButton());

      expect(screen.getByRole('alert')).toHaveTextContent(/copy the room URL from your browser’s address bar/i);
      expect(writeText).toHaveBeenCalledTimes(access === 'missing' ? 0 : 1);

      vi.stubGlobal('navigator', { clipboard });
      await userEvent.click(roomButton());

      expect(writeText).toHaveBeenCalledTimes(access === 'missing' ? 1 : 2);
      expect(writeText).toHaveBeenLastCalledWith(window.location.href);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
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
