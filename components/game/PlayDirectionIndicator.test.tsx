import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlayDirectionIndicator } from '@/components/game/PlayDirectionIndicator';

it('swaps arrow emphasis and announces the new direction when play reverses', () => {
  const view = render(<PlayDirectionIndicator direction={1} />);
  const status = screen.getByRole('status');
  const [left, right] = screen.getAllByRole('presentation');

  expect(screen.getByText('PLAY DIRECTION')).toBeVisible();
  expect(screen.queryByRole('img')).toBeNull();
  expect(status).toHaveTextContent('PLAY DIRECTION: clockwise');
  expect(left).toHaveClass('opacity-33');
  expect(right).toHaveClass('opacity-100');

  view.rerender(<PlayDirectionIndicator direction={-1} />);

  expect(status).toHaveTextContent('PLAY DIRECTION: counterclockwise');
  expect(left).toHaveClass('opacity-100');
  expect(right).toHaveClass('opacity-33');
});
