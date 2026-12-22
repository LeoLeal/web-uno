'use client';

import { useState } from 'react';
import { Card } from '@/lib/game/cards';
import { FEEDBACK_MS } from '@/hooks/useDrawFeedback';
import type { TransferCue } from '@/hooks/useSwapReactions';
import styles from './PlayerHand.module.css';
import { UnoCard } from '@/components/ui/UnoCard';
import { ChatInput } from './ChatInput';
import { cn } from '@/lib/utils';

interface PlayerHandProps {
  children?: React.ReactNode;
  handRef?: React.Ref<HTMLDivElement>;
  pendingCards?: number;
  skipId?: string;
  transfer?: TransferCue;
  reserveTransferSpace?: boolean;
  cards: Card[];
  playerNumber?: number;
  isMyTurn?: boolean;
  onCardClick?: (card: Card) => void;
  canPlayCard?: (card: Card) => boolean;
  score?: number;
  showScore?: boolean;
  onSendMessage?: (text: string) => void;
  className?: string;
}

const feedbackClass = cn(
  'absolute left-1/2 -translate-x-1/2 z-60 rounded-full bg-(--felt-dark) px-3 py-0.5 text-red-400 font-black tracking-widest drop-shadow-md pointer-events-none',
  styles.skipped
);

/**
 * Displays the player's hand as a fanned arc of cards at the bottom of the screen.
 * Cards are rotated to follow an arc curve with the center card highest.
 * Cards scale to fit within the screen width.
 */
export const PlayerHand = ({
  children,
  handRef,
  pendingCards = 0,
  skipId,
  transfer,
  reserveTransferSpace,
  cards,
  playerNumber,
  isMyTurn = false,
  onCardClick,
  canPlayCard,
  score,
  showScore = false,
  onSendMessage,
  className
}: PlayerHandProps) => {
  const cardCount = cards.length;
  const [dismissedSkip, setDismissedSkip] = useState<string>();
  if (isMyTurn && skipId && dismissedSkip !== skipId) setDismissedSkip(skipId);
  const showSkip = !isMyTurn && skipId && skipId !== dismissedSkip;

  /**
   * Calculate card spacing to fit within screen width.
   * More cards = tighter spacing.
   */
  const getCardSpacing = (): number => {
    // Card width in pixels (size="md" = 80px)
    const cardWidth = 80;
    // Available width (assuming ~90% of viewport on mobile, full on desktop)
    const availableWidth = typeof window !== 'undefined' 
      ? (window.innerWidth < 768 ? window.innerWidth * 0.9 : 600)
      : 600;
    
    if (cardCount <= 1) return 0;
    
    // Calculate how much overlap we need
    const totalCardsWidth = cardCount * cardWidth;
    const overlapNeeded = totalCardsWidth - availableWidth;
    
    // Convert to negative margin (overlap)
    // Minimum overlap is -12 (for few cards), maximum is -50 (for many cards)
    const spacing = Math.max(-50, Math.min(-12, -overlapNeeded / (cardCount - 1)));
    
    return spacing;
  };

  /**
   * Calculate fan angle and vertical offset for each card.
   * More cards = tighter spacing.
   */
  const getCardTransform = (index: number): { rotation: number; translateY: number } => {
    if (cardCount <= 1) return { rotation: 0, translateY: 0 };

    // A long hand can scroll past the player label, so keep its ends above it.
    const maxFanAngle = Math.min(cardCount * 5, 40);
    const angleStep = maxFanAngle / (cardCount - 1);
    const startAngle = -maxFanAngle / 2;
    const rotation = startAngle + index * angleStep;

    // Parabolic vertical offset: center cards are highest
    const normalizedPos = (index / (cardCount - 1)) * 2 - 1; // -1 to 1
    const translateY = normalizedPos * normalizedPos * 4;

    return { rotation, translateY };
  };

  // Calculate spacing once per render
  const cardSpacing = getCardSpacing();

  return (
    <div className={cn('fixed bottom-0 left-0 right-0 flex items-end justify-center pb-8 md:pb-6', className)}>
      {/* Turn indicator glow */}
      {isMyTurn && (
        <div className="absolute -inset-0 rounded-3xl bg-yellow-400/10 border border-yellow-400/30 animate-pulse pointer-events-none" />
      )}

      <div ref={handRef} className="relative bottom-5 -my-8 flex min-h-51 max-w-full items-end justify-center-safe overflow-x-auto overflow-y-hidden px-5 py-8 md:bottom-6">
        {cards.map((card, index) => {
          const { rotation, translateY } = getCardTransform(index);
          const marginLeft = index === 0 ? 0 : cardSpacing;
          const isPlayable = canPlayCard ? canPlayCard(card) : true;
          const canClick = isMyTurn && onCardClick && isPlayable;

          return (
            <button
              key={card.id}
              type="button"
              disabled={!canClick}
              aria-label={card.symbol === 'wild-draw4' ? 'Wild +4' : card.symbol === 'wild' ? 'Wild' : undefined}
              onClick={() => canClick && onCardClick(card)}
              className={cn(
                "shrink-0 transition-transform duration-200 ease-out",
                !isMyTurn && index >= cardCount - pendingCards && 'invisible',
                canClick && "hover:-translate-y-6 hover:z-50 cursor-pointer",
                isMyTurn && !isPlayable && "cursor-not-allowed brightness-50",
                !isMyTurn && "cursor-default"
              )}
              style={{
                marginLeft,
                transform: `rotate(${rotation}deg) translateY(${translateY}px)`,
                zIndex: index,
              }}
            >
              <UnoCard
                color={card.color}
                symbol={card.symbol}
                size="md"
              />
            </button>
          );
        })}
      </div>

      {transfer && (
        <div
          key={transfer.id}
          aria-hidden="true"
          className={cn(feedbackClass, 'w-max max-w-full whitespace-nowrap text-sm sm:text-base',
            isMyTurn || showSkip ? '-top-17' : '-top-8')}
          style={{ animationDuration: `${FEEDBACK_MS}ms` }}
        >
          {transfer.text}
        </div>
      )}
      {showSkip && (
        <div
          key={skipId}
          aria-hidden="true"
          className={cn(feedbackClass, '-top-8')}
          style={{ animationDuration: `${FEEDBACK_MS}ms` }}
        >
          SKIPPED
        </div>
      )}

      {/* "Your turn" label */}
      {isMyTurn && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-yellow-400 text-sm font-bold uppercase tracking-widest animate-bounce z-60">
          Your Turn!
        </div>
      )}

      {/* Chat Input Overlay — desktop only. On mobile, ChatInput lives in the top Drawer. */}
      {onSendMessage && (
        <div className={cn(
          "hidden md:block w-full max-w-[300px] sm:max-w-xs md:max-w-md px-2 sm:px-4 absolute transition-all duration-300 z-50",
          reserveTransferSpace ? 'bottom-60' : 'bottom-[220px]'
        )}>
          <ChatInput onSendMessage={onSendMessage} />
        </div>
      )}

      {/* Player score (multi-round games only) */}
      {showScore && (
        <div className={cn('absolute -top-8 right-8 text-sm text-(--cream-dark) opacity-70 font-medium',
          transfer && !isMyTurn && !showSkip && 'max-sm:-top-16')}>
          {score ?? 0} pts
        </div>
      )}

      {typeof playerNumber === 'number' && playerNumber > 0 && (
        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-xs md:text-sm font-semibold tracking-wide text-black bg-white/70 backdrop-blur-sm px-3 py-1  rounded-[9999px]  z-50">
          You are player number <b>{playerNumber}</b>
        </div>
      )}
      {children}
    </div>
  );
};
