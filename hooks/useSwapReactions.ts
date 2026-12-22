import { useEffect, useRef, useState } from 'react';
import { FEEDBACK_MS } from '@/hooks/useDrawFeedback';
import { ZERO_SWAP_PREFIX } from '@/lib/game/constants';
import type { GameStatus } from '@/hooks/useGameState';
import type { SwapOutcome } from '@/lib/game/swapOutcomes';

interface SwapReactionOptions {
  history?: SwapOutcome[];
  restoredSwaps?: SwapOutcome[];
  zeroSwap?: boolean;
  sevenSwap?: boolean;
  roomId: string;
  status: GameStatus;
  synced: boolean;
  myClientId: number | null;
  sendMessage: (text: string) => void;
}

export interface TransferCue {
  id: string;
  text: string;
  recipientName: string;
}

export const useSwapReactions = (options: SwapReactionOptions): TransferCue | undefined => {
  const previous = useRef<SwapReactionOptions | null>(null);
  const [cue, setCue] = useState<TransferCue>();
  const active = options.synced && options.status === 'PLAYING' && options.zeroSwap === true;

  useEffect(() => {
    if (!cue) return;
    const timer = window.setTimeout(() => setCue(undefined), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [cue]);

  useEffect(() => {
    const last = previous.current;
    // Advance the baseline even if chat isn't connected or sending fails.
    previous.current = options;
    const { history, restoredSwaps, sevenSwap, zeroSwap, roomId, status, synced, myClientId, sendMessage } = options;
    const restored = restoredSwaps !== undefined && restoredSwaps !== last?.restoredSwaps;
    if (cue && (!active || restored || roomId !== last?.roomId || myClientId !== last?.myClientId || !history?.length)) {
      // Discard transient feedback when the game or recovery baseline changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCue(undefined);
    }
    if (!synced || !history || !last?.history || roomId !== last.roomId || myClientId === null ||
        myClientId !== last.myClientId || status !== 'PLAYING') return;

    // A fresh host baseline separates historical swaps from live ones even on resume.
    if (!restored && (!last.synced || last.status !== 'PLAYING')) return;
    const baseline = restored ? restoredSwaps : last.history;
    const seen = new Set(baseline.map(event => event.id));
    for (const event of history) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      let text: string;
      if (event.kind === 'zero') {
        if (zeroSwap !== true) continue;
        const transfer = event.transfers.find(t => t.giverId === myClientId);
        if (!transfer) continue;
        text = `${ZERO_SWAP_PREFIX}${transfer.recipientName}`;
        setCue({ id: event.id, text, recipientName: transfer.recipientName });
      } else {
        if (sevenSwap !== true || (event.initiator !== myClientId && event.target !== myClientId)) continue;
        text = '🔄';
      }
      try {
        sendMessage(text);
      } catch (error) {
        console.warn('Could not send swap reaction', error);
      }
    }
  }, [options, active, cue]);
  return active ? cue : undefined;
};
