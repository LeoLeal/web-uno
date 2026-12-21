import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { GameBoard } from '@/components/game/GameBoard';
import { DEFAULT_SETTINGS } from '@/lib/game/settings';
import type { Card } from '@/lib/game/cards';

const players = [1, 2, 3].map(clientId => ({ clientId, name: `P${clientId}`, isHost: clientId === 1 }));
const seven: Card = { id: 'seven', symbol: '7', color: 'red' };
const other: Card = { id: 'other', symbol: '4', color: 'red' };
const props = {
  settings: { ...DEFAULT_SETTINGS, sevenSwap: true, forcePlay: true },
  players, myClientId: 1, hostId: 1, turnOrder: [1, 2], currentTurn: 1, direction: 1 as const,
  playerCardCounts: { 1: 2, 2: 3, 3: 1 }, hand: [seven, other],
  discardPile: [{ ...other, id: 'top' }], canPlayCard: () => true, canDraw: false, isMuted: true,
  onPlayCard: vi.fn(), onDrawCard: vi.fn(),
};
const clickSeven = () => fireEvent.click(screen.getByRole('button', { name: 'red 7 card' }));
const picker = () => screen.queryByRole('dialog', { name: 'Swap hands' });

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});

it('defers the play and offers only an eligible opponent and Cancel', () => {
  render(<GameBoard {...props} />);
  clickSeven();
  expect(props.onPlayCard).not.toHaveBeenCalled();
  const choices = within(picker()!).getAllByRole('button');
  expect(choices).toHaveLength(2);
  expect(choices[0]).toHaveAccessibleName('Swap with player 2, P2, 3 cards');
  expect(choices[1]).toHaveAccessibleName('Cancel');
  fireEvent.click(choices[0]);
  expect(props.onPlayCard).toHaveBeenCalledExactlyOnceWith('seven', undefined, 2);
  expect(picker()).toBeNull();
});

it.each(['Cancel', 'backdrop', 'Escape'])('cancels with %s and preserves Force Play', method => {
  render(<GameBoard {...props} />);
  clickSeven();
  if (method === 'Cancel') fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  if (method === 'backdrop') fireEvent.click(picker()!);
  if (method === 'Escape') fireEvent(picker()!, new Event('cancel', { cancelable: true }));
  expect(picker()).toBeNull();
  const draw = screen.getByRole('button', { name: 'Draw pile' });
  expect(draw).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(draw);
  expect(props.onDrawCard).not.toHaveBeenCalled();
  expect(props.onPlayCard).not.toHaveBeenCalled();
  clickSeven();
  expect(picker()).toBeVisible();
});

it.each([
  { currentTurn: 2 }, { isFrozen: true }, { hand: [seven] }, { hand: [other] },
  { canPlayCard: () => false }, { turnOrder: [1, 3] }, { players: players.slice(0, 1) },
  { orphanHands: [{ originalClientId: 2, originalName: 'P2', cards: [other] }] },
  { settings: DEFAULT_SETTINGS },
])('invalidates a stale choice on %j', changes => {
  const view = render(<GameBoard {...props} />);
  clickSeven();
  expect(picker()).toBeVisible();
  view.rerender(<GameBoard {...props} {...changes} />);
  expect(picker()).toBeNull();
  view.rerender(<GameBoard {...props} />);
  expect(picker()).toBeNull();
  expect(props.onPlayCard).not.toHaveBeenCalled();
});

it('preserves disabled, ordinary, final-seven and wild paths', () => {
  const view = render(<GameBoard {...props} currentTurn={2} />);
  clickSeven();
  view.rerender(<GameBoard {...props} canPlayCard={() => false} />);
  clickSeven();
  expect(picker()).toBeNull();
  expect(props.onPlayCard).not.toHaveBeenCalled();
  view.rerender(<GameBoard {...props} settings={DEFAULT_SETTINGS} />);
  clickSeven();
  view.rerender(<GameBoard {...props} hand={[seven]} />);
  clickSeven();
  view.rerender(<GameBoard {...props} hand={[other, { id: 'wild', symbol: 'wild' }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'red 4 card' }));
  fireEvent.click(screen.getByRole('button', { name: 'Wild' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose Blue' }));
  expect(props.onPlayCard.mock.calls).toEqual([['seven'], ['seven'], ['other'], ['wild', 'blue']]);
  expect(picker()).toBeNull();
});
