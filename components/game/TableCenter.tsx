'use client';

import { Card } from '@/lib/game/cards';
import { DiscardPile } from './DiscardPile';
import { DeckPile } from './DeckPile';
import { cn } from '@/lib/utils';
import { useBreakpoint } from '@/hooks/useBreakpoint';

interface TableCenterProps {
  pendingDrawCount?: number;
  deckRef?: React.Ref<HTMLDivElement>;
  discardPile: Card[];
  className?: string;
  /** Whether it's the current player's turn */
  isMyTurn?: boolean;
  /** Whether drawing is allowed (Force Play rule) */
  canDraw?: boolean;
  /** Called when the deck is clicked to draw a card */
  onDrawCard?: () => void;
  /** Client ID of the player who last played a card */
  lastPlayedBy?: number | null;
  /** Current player's client ID */
  myClientId?: number | null;
}

const pileWidths = { mobile: 80, desktop: 130, 'short-mobile': 52, 'short-desktop': 110 };

/**
 * Center table area containing the deck pile and discard pile side by side.
 */
export const TableCenter = ({ 
  pendingDrawCount,
  deckRef,
  discardPile, 
  className, 
  isMyTurn, 
  canDraw = true,
  onDrawCard,
  lastPlayedBy = null,
  myClientId = null,
}: TableCenterProps) => {
  const breakpoint = useBreakpoint();
  const cardWidth = pileWidths[breakpoint];
  const cardHeight = cardWidth * 1.5;

  return (
    <div
      className={cn(
        'flex items-center justify-center gap-12 md:gap-16',
        className
      )}
    >
      {/* Deck pile */}
      <div className="flex flex-col items-center gap-4 md:gap-5">
        <DeckPile
          pendingDrawCount={pendingDrawCount}
          deckRef={deckRef}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          isMyTurn={isMyTurn}
          canDraw={canDraw}
          onClick={onDrawCard}
        />
        <span className="text-xs text-(--cream-dark) opacity-50 font-mono">Draw</span>
      </div>

      {/* Discard pile */}
      <div className="flex flex-col items-center gap-4 md:gap-5">
        <DiscardPile 
          cards={discardPile} 
          cardWidth={cardWidth} 
          cardHeight={cardHeight}
          lastPlayedBy={lastPlayedBy}
          myClientId={myClientId}
        />
        <span className="text-xs text-(--cream-dark) opacity-50 font-mono">Discard</span>
      </div>
    </div>
  );
};
