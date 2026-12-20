import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DrawOutcome } from '@/lib/game/drawOutcomes';
import { DrawTrail } from '@/components/game/DrawTrail';

const anchor = (left: number, top: number, width: number, height: number) => {
  const node = document.createElement('div');
  node.getBoundingClientRect = () => new DOMRect(left, top, width, height);
  return node;
};

const event: DrawOutcome = { id: 'd', cause: 'draw', count: 1, initiator: 2, recipient: 2 };
const props = {
  event, local: false,
  deckRef: { current: anchor(100, 250, 80, 120) },
  handRef: { current: anchor(20, 600, 300, 140) },
  avatars: { current: new Map([[2, anchor(210, 60, 80, 80)]]) },
};

describe('DrawTrail', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it.each([false, true])('portals feedback above the table and removes it on unmount (reduced motion: %s)', reduced => {
    if (reduced) vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { unmount } = render(<DrawTrail {...props} />);
    const cue = reduced ? screen.getByText('+1') : screen.getByAltText('Card back');
    const overlay = cue.closest('[aria-hidden="true"]');
    expect(overlay?.parentElement).toBe(document.body);
    expect(overlay).toHaveClass('pointer-events-none');
    unmount();
    expect(overlay).not.toBeInTheDocument();
  });

  it.each([0, 1, 2, 3, 4])('stages %i penalty cards after the discard lands', count => {
    vi.useFakeTimers();
    render(<DrawTrail {...props} event={{ ...event, cause: 'wild-draw4', count }} />);
    const backs = () => screen.queryAllByAltText('Card back');
    expect(backs()).toHaveLength(count);
    backs().forEach((back, i) => {
      const { style } = back.closest<HTMLElement>('[style*="--dx"]')!;
      expect(style.animationDelay).toBe(`${600 + i * 60}ms`);
      expect(style.animationDuration).toBe('400ms');
    });
    act(() => vi.advanceTimersByTime(999));
    expect(backs()).toHaveLength(count);
    for (let i = 0; i < count; i++) {
      act(() => vi.advanceTimersByTime(i ? 60 : 1));
      expect(backs()).toHaveLength(count - i - 1);
    }
  });

  it('runs overlapping voluntary and opening draws independently', () => {
    vi.useFakeTimers();
    const opening: DrawOutcome = { ...event, id: 'open', cause: 'draw2', initiator: null, count: 2 };
    const view = render(<><DrawTrail {...props} event={opening} /></>);
    act(() => vi.advanceTimersByTime(100));
    view.rerender(<><DrawTrail {...props} event={opening} /><DrawTrail {...props} /></>);
    expect(screen.getAllByAltText('Card back')).toHaveLength(3);
    act(() => vi.advanceTimersByTime(360));
    expect(screen.getAllByAltText('Card back')).toHaveLength(1);
    act(() => vi.advanceTimersByTime(40));
    expect(screen.queryByAltText('Card back')).toBeNull();
  });

  it('accounts for a layout shift while the played card is landing', () => {
    vi.useFakeTimers();
    let resized: () => void;
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resized = callback; }
      observe() {}
      disconnect() {}
    });
    const avatar = anchor(202, 60, 80, 80);
    const avatars = { current: new Map([[2, avatar]]) };
    render(<DrawTrail {...props} avatars={avatars} event={{ ...event, cause: 'draw2', count: 2 }} />);
    avatar.getBoundingClientRect = () => new DOMRect(210, 60, 80, 80);
    act(() => resized());
    for (const back of screen.getAllByAltText('Card back')) {
      const flight = back.closest<HTMLElement>('[style*="--dx"]')!;
      expect(flight.style.getPropertyValue('--dx')).toBe('110px');
    }
  });
  it.each([[true, 30, 360], [false, 110, -210]] as const)('measures a face-down flight (local: %s)', (local, x, y) => {
    render(<DrawTrail {...props} local={local} />);
    const back = screen.getByAltText('Card back');
    expect(back).toHaveAttribute('src', '/cards/uno_card_back.png');
    expect(back.closest('[aria-hidden]')).toHaveClass('pointer-events-none');
    const flight = back.closest<HTMLElement>('[style*="--dx"]')!;
    expect(flight.style.getPropertyValue('--dx')).toBe(`${x}px`);
    expect(flight.style.getPropertyValue('--dy')).toBe(`${y}px`);
    expect(flight.style.left).toBe('100px');
    expect(flight.style.top).toBe('250px');
  });
});
