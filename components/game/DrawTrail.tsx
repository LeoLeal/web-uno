import { useLayoutEffect, useState, type CSSProperties, type Dispatch, type ReactPortal, type RefObject, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { UnoCard } from '@/components/ui/UnoCard';
import type { DrawOutcome } from '@/lib/game/drawOutcomes';
import { FEEDBACK_MS } from '@/hooks/useDrawFeedback';
import styles from './DrawTrail.module.css';

const FLIGHT_MS = 400;
const STAGGER_MS = 60;
const DISCARD_MS = 600;

interface DrawTrailProps {
  event: DrawOutcome;
  local: boolean;
  firstCardId?: string;
  reveal?: boolean;
  setPendingCards?: Dispatch<SetStateAction<number>>;
  deckRef: RefObject<HTMLDivElement | null>;
  handRef: RefObject<HTMLDivElement | null>;
  avatars: RefObject<Map<number, HTMLDivElement>>;
}

export const DrawTrail = ({
  event, local, firstCardId, deckRef, handRef, avatars, reveal, setPendingCards,
}: DrawTrailProps): ReactPortal | null => {
  const [path, setPath] = useState<CSSProperties>();
  const [badge, setBadge] = useState<CSSProperties>();
  const [arrived, setArrived] = useState(0);
  const [released, setReleased] = useState(false);
  // Draws append, so the first card stays put until the hand is played or swapped.
  const [initialFirstCardId] = useState(firstCardId);
  if (!released && (reveal || firstCardId !== initialFirstCardId)) setReleased(true);
  const delay = event.initiator !== null && event.cause !== 'draw' ? DISCARD_MS : 0;
  // Reserve one interval before cleanup so the last card can finish its flight.
  const stagger = Math.min(STAGGER_MS, Math.floor((FEEDBACK_MS - delay - FLIGHT_MS) / Math.max(1, event.count)));

  useLayoutEffect(() => {
    const target = local ? handRef.current : avatars.current.get(event.recipient);
    const end = target?.getBoundingClientRect();
    const source = deckRef.current;
    if (!source || !target || !end?.width || !event.count) return;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motion?.matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBadge({ left: end.left + end.width / 2, top: end.top + end.height / 2 });
      return;
    }
    const measure = () => {
      const deck = source.getBoundingClientRect();
      const destination = target.getBoundingClientRect();
      if (!deck.width || !destination.width) {
        setArrived(event.count);
        return;
      }
      setPath({
        left: deck.left, top: deck.top, width: deck.width, height: deck.height,
        '--dx': `${destination.left + destination.width / 2 - deck.left - deck.width / 2}px`,
        '--dy': `${destination.top + destination.height / 2 - deck.top - deck.height / 2}px`,
        '--scale': (local ? 80 : destination.width / 2) / deck.width,
      } as CSSProperties);
    };
    measure();
    const timers = Array.from({ length: event.count }, (_, index) =>
      window.setTimeout(() => setArrived(index + 1), delay + index * stagger + FLIGHT_MS)
    );
    // The discard entrance can temporarily shift the board by a scrollbar width.
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(document.documentElement);
    const finish = () => {
      timers.forEach(timer => window.clearTimeout(timer));
      setArrived(event.count);
    };
    window.addEventListener('resize', finish);
    motion?.addEventListener('change', finish);
    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
      observer?.disconnect();
      window.removeEventListener('resize', finish);
      motion?.removeEventListener('change', finish);
    };
  }, [event, delay, stagger, local, deckRef, handRef, avatars]);

  // Draws append to the hand. Each trail reserves just its own outstanding slots.
  useLayoutEffect(() => {
    if (!local || !path || released || !setPendingCards) return;
    const remaining = event.count - arrived;
    setPendingCards(n => n + remaining);
    return () => setPendingCards(n => n - remaining);
  }, [local, path, released, event.count, arrived, setPendingCards]);

  // Keep viewport-relative feedback outside the board's stacking context.
  if (badge) return createPortal(
    <span aria-hidden="true" style={badge} className="fixed z-50 -translate-1/2 rounded-full bg-black px-3 py-1 font-bold text-white pointer-events-none">
      +{event.count}
    </span>,
    document.body
  );
  if (!path || arrived >= event.count) return null;
  return createPortal(
    <div aria-hidden="true" className="fixed inset-0 z-50 overflow-hidden pointer-events-none">
      {Array.from({ length: event.count }, (_, index) => index >= arrived && (
        <div key={index} className={styles.flight} style={{
          ...path, animationDelay: `${delay + index * stagger}ms`, animationDuration: `${FLIGHT_MS}ms`,
        }}>
          <UnoCard symbol="back" style={{ width: '100%', height: '100%' }} />
        </div>
      ))}
    </div>,
    document.body
  );
};
