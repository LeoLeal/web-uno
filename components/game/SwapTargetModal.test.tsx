import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SwapTargetModal } from '@/components/game/SwapTargetModal';
import { getSwapChoices } from '@/components/game/swapChoices';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
});

const ann = { clientId: 8, name: 'Ann', playerNumber: 2, avatar: '🦊', cardCount: 1, isDisconnected: false };

it('lists active opponents in seat order and selects by keyboard', async () => {
  const user = userEvent.setup();
  const choices = getSwapChoices([
    { ...ann, clientId: 4, name: 'Bo', playerNumber: 3, cardCount: 5 },
    { ...ann, clientId: 5, playerNumber: undefined },
    { ...ann, clientId: 6, isDisconnected: true },
    { ...ann, clientId: 7, cardCount: 0 },
    ann,
  ]);
  const onSelect = vi.fn();
  render(<SwapTargetModal isOpen choices={choices} onSelect={onSelect} onCancel={vi.fn()} />);
  const dialog = screen.getByRole('dialog', { name: 'Swap hands' });
  const buttons = within(dialog).getAllByRole('button');
  expect(buttons).toHaveLength(3);
  expect(buttons[0]).toHaveAccessibleName('Swap with player 2, Ann, 1 card');
  expect(buttons[0]).toHaveTextContent('🦊#2Ann1 card');
  expect(buttons[1]).toHaveAccessibleName('Swap with player 3, Bo, 5 cards');
  expect(buttons[2]).toHaveAccessibleName('Cancel');
  buttons[0].focus();
  await user.tab();
  await user.keyboard('{Enter}');
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(4);
});

it('waits for explicit selection with one opponent', async () => {
  const onSelect = vi.fn();
  render(<SwapTargetModal isOpen choices={[ann]} onSelect={onSelect} onCancel={vi.fn()} />);
  expect(onSelect).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: /Swap with player 2/ }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(8);
});
