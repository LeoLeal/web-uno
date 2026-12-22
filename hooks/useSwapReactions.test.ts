import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useSwapReactions } from '@/hooks/useSwapReactions';

const first = { initiator: 1, target: 2, id: 'a' };
const second = { ...first, id: 'b' };
const third = { ...first, id: 'c' };
const mount = (myClientId = 1) => {
  const options: Parameters<typeof useSwapReactions>[0] = {
    myClientId, history: [first], synced: true, status: 'PLAYING', roomId: 'room', sevenSwap: true, sendMessage: vi.fn(),
  };
  const { rerender, result } = renderHook(useSwapReactions, { initialProps: options });
  return { options, rerender, result, sendMessage: vi.mocked(options.sendMessage) };
};

const rotation = (id: string, order = [1, 2, 3]) => {
  const names = ['', 'Alice', 'Bob Jr', 'Carol'];
  return {
    id, initiator: 1, kind: 'zero' as const,
    transfers: order.map((giverId, i) => {
      const recipientId = order[(i + 1) % order.length];
      return { giverId, recipientId, recipientName: names[recipientId] };
    }),
  };
};

it.each([
  [1, 'Bob Jr', 'Carol'], [2, 'Carol', 'Alice'], [3, 'Alice', 'Bob Jr'],
] as const)('uses the outgoing destination in both directions for player %i', (id, forward, reverse) => {
  const { options, result, rerender, sendMessage } = mount(id);
  const history = [first, rotation('forward')];
  rerender({ ...options, history, zeroSwap: true, sevenSwap: false });
  expect(result.current).toEqual({ id: 'forward', text: `🫴➡️${forward}`, recipientName: forward });
  rerender({ ...options, history: [...history, rotation('reverse', [1, 3, 2]), second], zeroSwap: true });
  expect(result.current?.text).toBe(`🫴➡️${reverse}`);
  expect(sendMessage.mock.calls).toEqual([[`🫴➡️${forward}`], [`🫴➡️${reverse}`], ...(id === 3 ? [] : [['🔄']])]);
});

it.each([false, undefined])('consumes disabled rotations without a cue: %s', zeroSwap => {
  const { options, rerender, result, sendMessage } = mount();
  const history = [first, rotation('rotation')];
  rerender({ ...options, zeroSwap, history });
  rerender({ ...options, zeroSwap: true, history });
  expect(result.current).toBeUndefined();
  expect(sendMessage).not.toHaveBeenCalled();
});

it('excludes bystanders', () => {
  const { options, rerender, result, sendMessage } = mount(4);
  rerender({ ...options, zeroSwap: true, history: [first, rotation('rotation')] });
  expect(result.current).toBeUndefined();
  expect(sendMessage).not.toHaveBeenCalled();
});

it('keeps the latest label through failed sends and consumes duplicate and batched IDs once', () => {
  const { options, rerender, result, sendMessage } = mount();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  sendMessage.mockImplementation(() => { throw new Error('offline'); });
  const history = [rotation('one'), rotation('one'), rotation('two')];
  rerender({ ...options, zeroSwap: true, history });
  rerender({ ...options, zeroSwap: true, history: structuredClone(history) });
  expect(result.current).toMatchObject({ id: 'two', text: '🫴➡️Bob Jr' });
  expect(sendMessage).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});

it('clears the cue across pauses, reconnects and room changes without replaying history', () => {
  const { options, rerender, result, sendMessage } = mount();
  const live = { ...options, zeroSwap: true, history: [rotation('one')] };
  rerender(live);
  expect(result.current?.id).toBe('one');
  rerender({ ...live, status: 'PAUSED_WAITING_PLAYER' });
  rerender({ ...live, history: [rotation('missed')] });
  expect(result.current).toBeUndefined();
  rerender({ ...live, synced: false });
  rerender(live);
  rerender({ ...live, roomId: 'other', history: [rotation('other')] });
  expect(result.current).toBeUndefined();
  expect(sendMessage).toHaveBeenCalledOnce();
});

it.each([1, 2, 3])('sends once per live event as player %i, including consecutive swaps', id => {
  const { options, rerender, sendMessage } = mount(id);
  expect(sendMessage).not.toHaveBeenCalled();
  const history = [first, second, third, third];
  rerender({ ...options, history });
  rerender({ ...options, history: structuredClone(history) });
  expect(sendMessage.mock.calls).toEqual(id === 3 ? [] : [['🔄'], ['🔄']]);
});

it('baselines on pause, resume, room change and reconnect without a confirmation', () => {
  const { options, rerender, sendMessage } = mount();
  rerender({ ...options, status: 'PAUSED_WAITING_PLAYER' });
  rerender({ ...options, history: [first, second] });
  rerender({ ...options, history: [first, second], synced: false });
  rerender({ ...options, history: [first, second, third] });
  rerender({ ...options, roomId: 'other', history: [] });
  rerender({ ...options, history: [first, second] });
  expect(sendMessage).not.toHaveBeenCalled();
  rerender({ ...options, history: [first, second, third] });
  expect(sendMessage).toHaveBeenCalledExactlyOnceWith('🔄');
});

it.each([false, undefined])('skips disabled events without replaying them: %s', sevenSwap => {
  const { options, rerender, sendMessage } = mount();
  rerender({ ...options, sevenSwap, history: [first, second] });
  rerender({ ...options, history: [first, second] });
  expect(sendMessage).not.toHaveBeenCalled();
});

it('consumes a failed reaction and continues with the next swap', () => {
  const { options, rerender, sendMessage } = mount();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  sendMessage.mockImplementationOnce(() => { throw new Error('offline'); });
  rerender({ ...options, history: [first, second] });
  rerender({ ...options, history: [first, second] });
  expect(sendMessage).toHaveBeenCalledOnce();
  rerender({ ...options, history: [first, second, third] });
  expect(sendMessage).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});
