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
  const { rerender } = renderHook(useSwapReactions, { initialProps: options });
  return { options, rerender, sendMessage: vi.mocked(options.sendMessage) };
};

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
