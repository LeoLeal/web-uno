import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { BoardSettings } from '@/components/game/BoardSettings';
import { BOOLEAN_SETTING_KEYS, BOOLEAN_SETTING_LABELS, DEFAULT_SETTINGS, SCORE_LIMITS, SETTING_DESCRIPTIONS, STARTING_HAND_SIZES } from '@/lib/game/settings';

it.each([[false, false], [false, true], [true, false], [true, true]])(
  'shows manual help for stacking %s and Force Play %s', async (drawStacking, forcePlay) => {
    const user = userEvent.setup();
    render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, drawStacking, forcePlay, sevenSwap: true }} />);
    const warning = screen.queryByRole('button', { name: 'Manual penalty draws' });
    if (!drawStacking || forcePlay) {
      expect(warning).toBeNull();
      return;
    }
    const stacking = screen.getByRole('button', { name: 'Draw Stacking' });
    const rules = screen.getByRole('group', { name: 'House rules' });
    expect(within(rules).getAllByRole('button').at(-1)).toBe(warning);
    await user.pointer([{ keys: '[TouchA]', target: warning! }]);
    expect(warning).toHaveAccessibleDescription(
      "Manual penalty draws Automatic penalty draws are disabled. Tap the draw pile to take the full penalty, even if you can't stack."
    );
    await user.click(stacking);
    expect(screen.getByRole('tooltip')).not.toHaveTextContent('Automatic penalty draws are disabled');
  }
);

it('switches local help with keyboard, touch and click, and dismisses on repeat, outside or Escape', async () => {
  const user = userEvent.setup();
  render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, drawStacking: true, forcePlay: true }} />);
  const stacking = screen.getByRole('button', { name: 'Draw Stacking' });
  const force = screen.getByRole('button', { name: 'Force Play' });
  await user.tab();
  await user.keyboard('{Enter}');
  expect(stacking).toHaveAccessibleDescription(`Draw Stacking ${SETTING_DESCRIPTIONS.drawStacking}`);
  await user.click(force);
  expect(screen.getByRole('tooltip')).toHaveTextContent(SETTING_DESCRIPTIONS.forcePlay);
  expect(stacking).toHaveAttribute('aria-expanded', 'false');
  await user.click(force);
  expect(screen.queryByRole('tooltip')).toBeNull();
  await user.pointer([{ keys: '[TouchA]', target: stacking }]);
  expect(screen.getByRole('tooltip')).toHaveTextContent(SETTING_DESCRIPTIONS.drawStacking);
  await user.pointer([{ keys: '[TouchA]', target: document.body }]);
  expect(screen.queryByRole('tooltip')).toBeNull();
  await user.click(force);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it.each(STARTING_HAND_SIZES)('shows a read-only starting size of %i without a rules row', startingHandSize => {
  render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, startingHandSize }} />);
  const basic = screen.getByRole('group', { name: 'Basic settings' });
  expect(basic).toHaveTextContent(`Starting hand: ${startingHandSize} cards`);
  expect(basic).toHaveTextContent('Single Round');
  expect(within(basic).queryByRole('button')).toBeNull();
  expect(screen.queryByRole('group', { name: 'House rules' })).toBeNull();
});

it.each(SCORE_LIMITS)('shows score mode %s', scoreLimit => {
  render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, scoreLimit }} />);
  const value = scoreLimit === Infinity ? 'Endless ∞' : scoreLimit === null ? 'Single Round' : `${scoreLimit} pts`;
  expect(screen.getByRole('group', { name: 'Basic settings' })).toHaveTextContent(`Score mode: ${value}`);
});

it.each(BOOLEAN_SETTING_KEYS)('filters enabled rule %s', key => {
  render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, [key]: true }} />);
  const rules = screen.getByRole('group', { name: 'House rules' });
  for (const rule of BOOLEAN_SETTING_KEYS) {
    const button = within(rules).queryByRole('button', { name: BOOLEAN_SETTING_LABELS[rule] });
    expect(Boolean(button)).toBe(rule === key);
  }
  expect(screen.queryByText('Coming soon')).toBeNull();
});
