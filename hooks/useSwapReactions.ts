import { useEffect, useRef } from 'react';
import type { GameStatus } from '@/hooks/useGameState';
import type { SwapOutcome } from '@/lib/game/swapOutcomes';

interface SwapReactionOptions {
  history?: SwapOutcome[];
  restoredSwaps?: SwapOutcome[];
  sevenSwap?: boolean;
  roomId: string;
  status: GameStatus;
  synced: boolean;
  myClientId: number | null;
  sendMessage: (text: string) => void;
}

export const useSwapReactions = (options: SwapReactionOptions): void => {
  const previous = useRef<SwapReactionOptions | null>(null);
  useEffect(() => {
    const last = previous.current;
    // Advance the baseline even if chat isn't connected or sending fails.
    previous.current = options;
    const { history, restoredSwaps, sevenSwap, roomId, status, synced, myClientId, sendMessage } = options;
    if (!synced || !history || !last?.history || roomId !== last.roomId || myClientId === null ||
        myClientId !== last.myClientId || sevenSwap !== true || status !== 'PLAYING') return;

    // A fresh host baseline separates historical swaps from live ones even on resume.
    const restored = restoredSwaps !== undefined && restoredSwaps !== last.restoredSwaps;
    if (!restored && (!last.synced || last.status !== 'PLAYING')) return;
    const baseline = restored ? restoredSwaps : last.history;
    const seen = new Set(baseline.map(event => event.id));
    for (const { id, initiator, target } of history) {
      if (seen.has(id) || (initiator !== myClientId && target !== myClientId)) continue;
      seen.add(id);
      try {
        sendMessage('🔄');
      } catch (error) {
        console.warn('Could not send swap reaction', error);
      }
    }
  }, [options]);
};
