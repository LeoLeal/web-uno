import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { useGameState } from '@/hooks/useGameState';
import { FEEDBACK_MS, useDrawFeedback } from '@/hooks/useDrawFeedback';
import { HISTORY_LIMIT, recordOutcome } from '@/lib/game/drawOutcomes';

let doc: Y.Doc;
vi.mock('@/components/providers/GameProvider', () => ({ useGame: () => ({ doc }) }));

const draw = () => recordOutcome(doc.getMap('gameState'), { cause: 'draw', initiator: 2, recipient: 2, count: 1 });
const mount = () => renderHook(({ synced, roomId }) => {
  const { status, drawOutcomes: history } = useGameState();
  return useDrawFeedback({ status, history, synced, roomId });
}, { initialProps: { synced: true, roomId: 'a' } });

describe('live room draw feedback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    doc = new Y.Doc();
    doc.getMap('gameState').set('status', 'PLAYING');
  });
  afterEach(() => { vi.useRealTimers(); });

  it('accepts missing history and delivers rapid batches once in order', () => {
    const { result, rerender } = mount();
    expect(result.current).toEqual([]);
    act(() => { draw(); draw(); });
    expect(result.current).toHaveLength(2);
    expect(result.current).toEqual(doc.getMap('gameState').get('drawOutcomes'));
    rerender({ synced: true, roomId: 'a' });
    act(() => { doc.getMap('gameState').set('currentTurn', 3); });
    expect(result.current).toHaveLength(2);
    act(() => { vi.advanceTimersByTime(100); draw(); });
    act(() => { vi.advanceTimersByTime(FEEDBACK_MS - 100); });
    expect(result.current).toHaveLength(1);
  });

  it('ignores the initial snapshot and detects a new draw after eviction', () => {
    for (let i = 0; i < HISTORY_LIMIT; i++) draw();
    const { result } = mount();
    expect(result.current).toHaveLength(0);
    act(draw);
    expect(result.current).toHaveLength(1);
  });

  it.each([
    ['draw2', 1, 1, '😈'], ['wild-draw4', 1, 2, '😭'], ['draw2', 1, 3, null],
    ['draw2', null, 2, '😭'], ['draw2', null, 1, null], ['skip', 1, 2, null], ['draw', 2, 2, null],
  ] as const)('handles %s from %s as player %i', (cause, initiator, myClientId, reaction) => {
    const sendMessage = vi.fn();
    const { rerender } = renderHook(() => {
      const { status, drawOutcomes: history } = useGameState();
      return useDrawFeedback({ status, history, synced: true, roomId: 'a', myClientId, sendMessage });
    });
    act(() => recordOutcome(doc.getMap('gameState'), {
      cause, initiator, recipient: 2, count: { draw: 1, skip: 0, draw2: 2, 'wild-draw4': 4 }[cause],
    }));
    rerender();
    act(() => { doc.getMap('gameState').set('direction', -1); });
    expect(sendMessage.mock.calls).toEqual(reaction ? [[reaction]] : []);
  });

  it.each(['LOBBY', 'ROUND_ENDED'])('delivers a live opening effect from %s exactly once', status => {
    const state = doc.getMap('gameState');
    state.set('status', status);
    const { result } = mount();
    act(() => doc.transact(() => {
      state.set('status', 'PLAYING');
      state.set('drawOutcomes', []);
      recordOutcome(state, { cause: 'draw2', initiator: null, recipient: 1, count: 2 });
    }));
    expect(result.current).toHaveLength(1);
    act(() => { state.set('status', 'ROUND_ENDED'); });
    expect(result.current).toEqual([]);
    act(() => { state.set('status', 'PLAYING'); });
    expect(result.current).toEqual([]);
  });

  it('discards paused and disconnected updates and cancels timers on unmount', () => {
    const state = doc.getMap('gameState');
    const { result, rerender, unmount } = mount();
    act(draw);
    act(() => { state.set('status', 'PAUSED_WAITING_PLAYER'); });
    expect(result.current).toEqual([]);
    act(() => { draw(); state.set('status', 'PLAYING'); });
    expect(result.current).toEqual([]);
    rerender({ synced: false, roomId: 'a' });
    act(draw);
    rerender({ synced: true, roomId: 'a' });
    expect(result.current).toEqual([]);
    act(draw);
    expect(result.current).toHaveLength(1);
    rerender({ synced: true, roomId: 'b' });
    expect(result.current).toEqual([]);
    act(draw);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the board live through chat failure and never retries a reaction', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sendMessage = vi.fn(() => { throw new Error('socket unavailable'); });
    const { result, rerender } = renderHook((synced: boolean) => {
      const { status, drawOutcomes: history } = useGameState();
      return useDrawFeedback({ status, history, synced, roomId: 'a', myClientId: 1, sendMessage });
    }, { initialProps: true });
    const penalty = () => recordOutcome(doc.getMap('gameState'), {
      cause: 'draw2', initiator: 1, recipient: 2, count: 2,
    });
    act(penalty);
    expect(result.current[0].cause).toBe('draw2');
    rerender(false);
    act(penalty);
    rerender(true);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual([]);
    warn.mockRestore();
  });
});
