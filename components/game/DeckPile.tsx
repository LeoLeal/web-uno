'use client';

import { UnoCard } from '@/components/ui/UnoCard';
import { cn } from '@/lib/utils';

interface DeckPileProps {
  deckRef?: React.Ref<HTMLDivElement>;
  className?: string;
  /** Card dimensions - defaults to mobile size (80x120) */
  cardWidth?: number;
  cardHeight?: number;
  /** Whether it's the current player's turn */
  isMyTurn?: boolean;
  /** Whether the player is allowed to draw (Force Play rule) */
  canDraw?: boolean;
  /** Called when the deck is clicked to draw a card */
  onClick?: () => void;
}

const DEFAULT_WIDTH = 80;
const DEFAULT_HEIGHT = 120;

/**
 * Deck pile shown as stacked card backs with slight offset for depth illusion.
 * Uses UnoCard with symbol='back' for consistent sizing with the discard pile.
 */
export const DeckPile = ({
  deckRef,
  className,
  cardWidth = DEFAULT_WIDTH,
  cardHeight = DEFAULT_HEIGHT,
  isMyTurn = false,
  canDraw = true,
  onClick
}: DeckPileProps) => {
  const canClick = isMyTurn && canDraw && onClick;

  return (
    <div
      ref={deckRef}
      className={cn(
        'relative',
        canClick && 'cursor-pointer hover:scale-105 active:scale-95 transition-transform',
        !canClick && 'cursor-default',
        className
      )}
      style={{ width: cardWidth, height: cardHeight }}
      onClick={() => canClick && onClick()}
    >
      {/* Stack layers for depth effect */}
      {[2, 1, 0].map((offset) => (
        <div
          key={offset}
          className="absolute"
          style={{
            top: -offset * 2,
            left: -offset * 1,
            zIndex: 3 - offset,
          }}
        >
          <UnoCard symbol="back" style={{ width: cardWidth, height: cardHeight }} />
        </div>
      ))}
    </div>
  );
};
