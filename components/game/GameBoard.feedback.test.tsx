import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '@/components/game/GameBoard';
import { useDrawFeedback } from '@/hooks/useDrawFeedback';
import { useSwapReactions } from '@/hooks/useSwapReactions';
import { DEFAULT_SETTINGS } from '@/lib/game/settings';
import { Drawer } from '@/components/ui/Drawer';
import { ChatInput } from '@/components/game/ChatInput';
import { useState } from 'react';
import type { DrawOutcome } from '@/lib/game/drawOutcomes';
import { type Card, isCardPlayable } from '@/lib/game/cards';

const penalty: DrawOutcome = { id: 'p', initiator: 1, recipient: 2, cause: 'draw2', count: 2 };
const hand: Card[] = [
  { id: 'one', color: 'red', symbol: '1' },
  { id: 'two', color: 'red', symbol: '2' },
  { id: 'three', color: 'red', symbol: '3' },
];
const props = {
  players: [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 })),
  hostId: 1, myClientId: 2, currentTurn: 3, turnOrder: [1, 2, 3], hand, discardPile: [hand[0]],
  direction: 1 as const,
  playerCardCounts: { 1: 3, 2: 3, 3: 4 }, feedback: [penalty], isMuted: true,
};

describe('game board feedback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 120));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const hidden = () => document.querySelectorAll('.invisible');

  it('shows the newest transfer for two seconds without interrupting the active turn', () => {
    const onPlayCard = vi.fn();
    const Board = ({ ids }: { ids: string[] }) => {
      const transfer = useSwapReactions({
        roomId: 'room', status: 'PLAYING', synced: true, myClientId: 2, zeroSwap: true, sendMessage: vi.fn(),
        history: ids.map(id => ({
          id, kind: 'zero', initiator: 1, transfers: [
            { giverId: 2, recipientId: 3, recipientName: 'P3' },
            { giverId: 3, recipientId: 1, recipientName: 'P1' },
            { giverId: 1, recipientId: 2, recipientName: 'P2' },
          ],
        })),
      });
      return <GameBoard {...props} settings={{ ...DEFAULT_SETTINGS, zeroSwap: true }} feedback={[]}
        transfer={transfer} currentTurn={2} onPlayCard={onPlayCard} canPlayCard={() => true} />;
    };
    const view = render(<Board ids={[]} />);
    view.rerender(<Board ids={['a']} />);
    const label = screen.getByText('🫴➡️P3');
    expect(label).toBeVisible();
    expect(screen.getByRole('status', { name: 'Card actions' })).toHaveTextContent('You passed your hand to P3.');
    expect(screen.getByText('Your Turn!')).toBeVisible();
    expect(screen.queryByText('SKIPPED')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'red 1 card' }));
    expect(onPlayCard).toHaveBeenCalledExactlyOnceWith('one');
    act(() => vi.advanceTimersByTime(1000));
    view.rerender(<Board ids={['a', 'b']} />);
    expect(screen.getByText('🫴➡️P3')).not.toBe(label);
    act(() => vi.advanceTimersByTime(1999));
    expect(screen.getByText('🫴➡️P3')).toBeVisible();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('🫴➡️P3')).toBeNull();
    expect(screen.getByText('Your Turn!')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Card actions' })).toBeEmptyDOMElement();
    view.rerender(<Board ids={['a', 'b', 'c']} />);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([6, 32])('finishes all %i arrivals and releases the hand before expiry', count => {
    const cards = Array.from({ length: count + 1 }, (_, i) => ({ ...hand[0], id: String(i) }));
    const feedback = [{ ...penalty, count }];
    const view = render(<GameBoard {...props} hand={cards} feedback={feedback} />);
    expect(hidden()).toHaveLength(count);
    const flights = () => screen.getAllByAltText('Card back').filter(back => !view.container.contains(back));
    expect(flights()).toHaveLength(count);
    act(() => vi.advanceTimersByTime(1999));
    expect(hidden()).toHaveLength(0);
    expect(flights()).toHaveLength(0);
    view.unmount();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<GameBoard {...props} hand={cards} feedback={feedback} />);
    expect(screen.getByText(`+${count}`)).toBeVisible();
    expect(hidden()).toHaveLength(0);
  });

  it('updates the public amount, accepts once and blocks forced and off-turn draws', () => {
    const onDrawCard = vi.fn();
    const board = { ...props, onDrawCard, feedback: [], currentTurn: 2 };
    const view = render(<GameBoard {...board} pendingDrawCount={2} />);
    const deck = screen.getByRole('button', { name: 'Draw pile: 2 cards pending' });
    expect(deck).toHaveTextContent('+2');
    view.rerender(<GameBoard {...board} pendingDrawCount={6} />);
    expect(deck).toHaveAccessibleName('Draw pile: 6 cards pending');
    fireEvent.click(screen.getByText('+6'));
    view.rerender(<GameBoard {...board} pendingDrawCount={6} canDraw={false} />);
    fireEvent.click(deck);
    view.rerender(<GameBoard {...board} pendingDrawCount={6} currentTurn={1} />);
    fireEvent.click(deck);
    expect(onDrawCard).toHaveBeenCalledTimes(1);
    view.rerender(<GameBoard {...board} />);
    expect(deck).toHaveAccessibleName('Draw pile');
    expect(screen.queryByText('+6')).toBeNull();
  });

  it('dims illegal replies and lets the player cancel or choose a Wild +4 color', () => {
    const onPlayCard = vi.fn();
    const top: Card = { id: 'top', symbol: 'wild-draw4', color: 'red' };
    render(<GameBoard {...props} feedback={[]} currentTurn={2} pendingDrawCount={4}
      hand={[...hand, { id: 'four', symbol: 'wild-draw4' }]} discardPile={[top]}
      canPlayCard={card => isCardPlayable(card, top, 4)} onPlayCard={onPlayCard} />);
    const invalid = screen.getByRole('button', { name: 'red 1 card' });
    expect(invalid).toBeDisabled();
    expect(invalid).toHaveClass('brightness-50');
    fireEvent.click(invalid);
    const dialog = screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
    const four = screen.getByRole('button', { name: 'Wild +4' });
    fireEvent.click(four);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onPlayCard).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /4 cards pending/ })).toHaveTextContent('+4');
    fireEvent.click(four);
    fireEvent.click(screen.getByRole('button', { name: 'Choose Blue' }));
    expect(onPlayCard.mock.calls).toEqual([['four', 'blue']]);
  });

  it('places play direction after opponents and before both piles', () => {
    render(<GameBoard {...props} feedback={[]} />);
    const label = screen.getByText('PLAY DIRECTION');
    expect(screen.getByText('P3')).toAppearBefore(label);
    expect(label).toAppearBefore(screen.getByText('Draw'));
    expect(label).toAppearBefore(screen.getByText('Discard'));
  });

  it('keeps the full scored roster accessible separately from the direction and piles', () => {
    const turnOrder = Array.from({ length: 10 }, (_, i) => i + 1);
    const players = turnOrder.map(clientId => ({ clientId, name: `Player ${clientId}`, isHost: clientId === 1 }));
    render(
      <GameBoard
        {...props}
        players={players}
        turnOrder={turnOrder}
        scoreLimit={200}
        scores={{ 10: 42 }}
        feedback={[]}
      />
    );

    const roster = screen.getByRole('region', { name: 'Opponents' });
    expect(within(roster).getAllByText(/^Player \d+$/)).toHaveLength(9);
    expect(within(roster).getByText('42 pts')).toBeVisible();
    expect(roster).not.toContainElement(screen.getByText('PLAY DIRECTION'));
    expect(roster).not.toContainElement(screen.getByText('Draw'));
  });

  it('preserves an open drawer and focused draft and shows only the opponent reaction until expiry', () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const sendMessage = vi.fn();
    const timestamp = Date.now();
    const Room = ({ history }: { history: DrawOutcome[] }) => {
      const [open, setOpen] = useState(true);
      const feedback = useDrawFeedback({
        history, roomId: 'test', synced: true, status: 'PLAYING', myClientId: 2, sendMessage,
      });
      const messages = history.length ? [
        { id: 'a', clientId: 1, text: '😈', timestamp },
        { id: 'b', clientId: 2, text: '😭', timestamp },
      ] : [];
      return <>
        <Drawer isOpen={open} onOpenChange={setOpen}>
          <ChatInput onSendMessage={() => setOpen(false)} focusBehaviorOnSubmit="blur" />
        </Drawer>
        <GameBoard {...props} feedback={feedback} chatMessages={messages} />
      </>;
    };
    const view = render(<Room history={[]} />);
    const input = screen.getByRole('textbox');
    input.focus();
    fireEvent.change(input, { target: { value: 'draft' } });
    view.rerender(<Room history={[penalty]} />);
    expect(sendMessage).toHaveBeenCalledWith('😭');
    expect(screen.getByLabelText('Close drawer')).toBeVisible();
    expect(input).toHaveValue('draft');
    expect(input).toHaveFocus();
    expect(screen.queryByText('😭')).toBeNull();
    expect(screen.getByText('😈')).toBeVisible();
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.queryByText('😈')).toBeNull();
  });

  it.each(['skip', 'draw2', 'wild-draw4'] as const)('shows SKIPPED only to the recipient of %s', cause => {
    const feedback = [{ ...penalty, cause, count: cause === 'skip' ? 0 : 2 }];
    const view = render(<GameBoard {...props} feedback={feedback} />);
    expect(screen.getByText('SKIPPED')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Card actions' })).toHaveTextContent('missed a turn');
    if (cause === 'skip') expect(hidden()).toHaveLength(0);
    view.rerender(<GameBoard {...props} feedback={feedback} myClientId={1} />);
    expect(screen.queryByText('SKIPPED')).toBeNull();
  });

  it('does not label voluntary draws or a direction change as skips', () => {
    const view = render(<GameBoard {...props} feedback={[{ ...penalty, cause: 'draw', count: 1 }]} />);
    expect(screen.queryByText('SKIPPED')).toBeNull();
    expect(screen.getByRole('status', { name: 'Card actions' })).toHaveTextContent('You drew 1 card.');
    view.rerender(<GameBoard {...props} feedback={[]} discardPile={[{ id: 'r', symbol: 'reverse', color: 'red' }]} />);
    expect(screen.queryByText('SKIPPED')).toBeNull();
  });

  it('keeps the newest skip until its own timer ends', () => {
    const Board = ({ history }: { history: DrawOutcome[] }) => {
      const feedback = useDrawFeedback({ history, roomId: 'test', synced: true, status: 'PLAYING' });
      return <GameBoard {...props} feedback={feedback} />;
    };
    const view = render(<Board history={[]} />);
    view.rerender(<Board history={[penalty]} />);
    act(() => vi.advanceTimersByTime(1200));
    view.rerender(<Board history={[penalty, { ...penalty, id: 'next' }]} />);
    act(() => vi.advanceTimersByTime(800));
    expect(screen.getByText('SKIPPED')).toBeVisible();
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.queryByText('SKIPPED')).toBeNull();
  });

  it('reserves incoming cards and reveals each at arrival', () => {
    render(<GameBoard {...props} />);
    expect(hidden()).toHaveLength(2);
    act(() => vi.advanceTimersByTime(1000));
    expect(hidden()).toHaveLength(1);
    expect(hidden()[0].querySelector('img')).toHaveAttribute('alt', 'red 3 card');
    act(() => vi.advanceTimersByTime(60));
    expect(hidden()).toHaveLength(0);
  });

  it('shows a rotated hand immediately and reserves only subsequent draws', () => {
    const settings = { ...DEFAULT_SETTINGS, zeroSwap: true };
    const view = render(<GameBoard {...props} settings={settings} />);
    act(() => vi.advanceTimersByTime(700));
    expect(hidden()).toHaveLength(2);

    const received: Card = { id: 'received', color: 'green', symbol: '2' };
    const rotated = {
      ...props, settings, currentTurn: 1, hand: [received],
      discardPile: [{ id: 'zero', color: 'red', symbol: '0' } satisfies Card],
    };
    view.rerender(<GameBoard {...rotated} />);
    expect(screen.getByRole('button', { name: 'green 2 card' })).not.toHaveClass('invisible');
    expect(screen.getByText('SKIPPED')).toBeVisible();

    const transfer = { id: 'swap', text: '🫴➡️P3', recipientName: 'P3' };
    const next = { ...penalty, id: 'next' };
    const drawn: Card[] = [
      { id: 'four', color: 'blue', symbol: '4' },
      { id: 'five', color: 'blue', symbol: '5' },
    ];
    view.rerender(<GameBoard {...rotated} transfer={transfer} feedback={[penalty, next]}
      hand={[received, ...drawn]} />);
    expect(hidden()).toHaveLength(2);
    act(() => vi.advanceTimersByTime(360));
    expect(hidden()).toHaveLength(2);
    act(() => vi.advanceTimersByTime(700));
    expect(hidden()).toHaveLength(0);
  });

  it('allows an immediate play and keeps cards revealed after the turn', () => {
    const onPlayCard = vi.fn();
    const view = render(<GameBoard {...props} />);
    view.rerender(<GameBoard {...props} currentTurn={2} onPlayCard={onPlayCard} canPlayCard={() => true} />);
    expect(screen.getByText('Your Turn!')).toBeVisible();
    expect(screen.queryByText('SKIPPED')).toBeNull();
    expect(hidden()).toHaveLength(0);
    fireEvent.click(screen.getByAltText('red 3 card'));
    expect(onPlayCard).toHaveBeenCalledWith('three');
    view.rerender(<GameBoard {...props} />);
    expect(screen.queryByText('SKIPPED')).toBeNull();
    expect(hidden()).toHaveLength(0);
  });

  it('releases reservations on resize or cancellation', () => {
    const view = render(<GameBoard {...props} />);
    fireEvent(window, new Event('resize'));
    expect(hidden()).toHaveLength(0);
    view.rerender(<GameBoard {...props} feedback={[{ ...penalty, id: 'new' }]} />);
    expect(hidden()).toHaveLength(2);
    view.rerender(<GameBoard {...props} feedback={[]} />);
    expect(hidden()).toHaveLength(0);
  });

  it('shows a stationary count when motion is reduced', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<GameBoard {...props} />);
    expect(screen.getByText('+2')).toBeVisible();
    expect(hidden()).toHaveLength(0);
  });

  it('leaves cards visible if the deck cannot be measured', () => {
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockReturnValue(new DOMRect());
    render(<GameBoard {...props} />);
    expect(hidden()).toHaveLength(0);
  });
});
