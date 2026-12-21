import { useLayoutEffect, useRef, useState } from 'react';
import type { GameStatus } from '@/hooks/useGameState';
import type { DrawOutcome } from '@/lib/game/drawOutcomes';
import { playSound } from '@/lib/audio/playback';

interface FeedbackOptions {
  drawStacking?: boolean;
  pendingDrawCount?: number;
  isMuted?: boolean;
  history?: DrawOutcome[];
  restoredOutcomes?: DrawOutcome[];
  status: GameStatus;
  synced: boolean;
  roomId: string;
  myClientId?: number | null;
  sendMessage?: (text: string) => void;
}

export const FEEDBACK_MS = 2000;

/** Establish a baseline on sync; only an already connected room sees a live deal. */
export const useDrawFeedback = ({
  history, restoredOutcomes, status, synced, roomId, myClientId, sendMessage, drawStacking, pendingDrawCount, isMuted,
}: FeedbackOptions): DrawOutcome[] => {
  const [active, setActive] = useState<DrawOutcome[]>([]);
  const previous = useRef<FeedbackOptions | null>(null);
  const playing = synced && status === 'PLAYING';
  const timers = useRef(new Set<number>());

  useLayoutEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(timer => window.clearTimeout(timer));
      pending.clear();
    };
  }, [playing, roomId, restoredOutcomes]);

  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { history, restoredOutcomes, status, synced, roomId, pendingDrawCount };
    const restored = restoredOutcomes !== undefined && restoredOutcomes !== last?.restoredOutcomes;
    // Removing a responder can cause a fresh automatic draw in the resume transaction.
    const settledOnResume = drawStacking && last?.pendingDrawCount && !pendingDrawCount;
    if (!playing || !history || !last?.history || (!last.synced && !restored) ||
        last.roomId !== roomId || (last.status === 'PAUSED_WAITING_PLAYER' && !settledOnResume)) {
      // Clear stale effects before the browser paints a restored board.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(current => current.length ? [] : current);
      return;
    }

    const baseline = restored ? restoredOutcomes : last.history;
    const seen = new Set(baseline.map(event => event.id));
    const fresh = history.filter(event => !seen.has(event.id));
    if (restored || fresh.length) {
      setActive(current => restored ? fresh : [...current, ...fresh]);
    }
    if (!fresh.length) return;
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setActive(current => current.filter(event => !fresh.includes(event)));
    }, FEEDBACK_MS);
    timers.current.add(timer);

    for (const event of fresh) {
      if (drawStacking && !isMuted && event.count > 0) void playSound('/sounds/draw-card.mp3');
      if (myClientId == null || !sendMessage) continue;
      if (event.cause !== 'draw2' && event.cause !== 'wild-draw4') continue;
      const reaction = event.initiator === myClientId ? '😈' : event.recipient === myClientId ? '😭' : null;
      if (!reaction) continue;
      try {
        sendMessage(reaction);
      } catch (error) {
        console.warn('Could not send draw reaction', error);
      }
    }
  }, [history, restoredOutcomes, status, synced, roomId, playing, myClientId, sendMessage, drawStacking, pendingDrawCount, isMuted]);

  return active;
};
