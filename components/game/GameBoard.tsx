'use client';

import { useRef, useState } from 'react';
import { DrawTrail } from '@/components/game/DrawTrail';
import { BoardSettings } from '@/components/game/BoardSettings';
import { DEFAULT_SETTINGS, type GameSettings } from '@/lib/game/settings';
import { Card, CardColor, isWildCard, requiresSwapTarget } from '@/lib/game/cards';
import { SwapTargetModal } from '@/components/game/SwapTargetModal';
import { getSwapChoices } from '@/components/game/swapChoices';
import { Player } from '@/hooks/useRoom';
import { OrphanHand } from '@/hooks/useGameState';
import { OpponentRow } from './OpponentRow';
import chatStyles from './ChatBalloon.module.css';
import { PlayDirectionIndicator } from './PlayDirectionIndicator';
import { TableCenter } from './TableCenter';
import { PlayerHand } from './PlayerHand';
import { WildColorModal } from './WildColorModal';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/lib/websocket/ChatNetwork';
import type { DrawOutcome } from '@/lib/game/drawOutcomes';
import type { TransferCue } from '@/hooks/useSwapReactions';

interface GameBoardProps {
  settings?: GameSettings;
  pendingDrawCount?: number;
  feedback?: DrawOutcome[];
  lastDrawBeforeRotationId?: string;
  transfer?: TransferCue;
  /** All players in the game */
  players: Player[];
  /** Current player's client ID */
  myClientId: number | null;
  /** Host's client ID */
  hostId: number | null | undefined;
  /** Whose turn it is */
  currentTurn: number | null;
  direction: 1 | -1;
  /** Locked player turn order for the current game */
  turnOrder: number[];
  /** Current player's hand */
  hand: Card[];
  /** Cards in the discard pile */
  discardPile: Card[];
  /** Map of clientId -> card count */
  playerCardCounts: Record<number, number>;
  /** Cumulative scores (multi-round games only) */
  scores?: Record<number, number>;
  /** Score limit for multi-round games (null = single round) */
  scoreLimit?: number | null;
  /** Orphan hands for disconnected players */
  orphanHands?: OrphanHand[];
  /** Whether interaction is frozen (e.g., during pause) */
  isFrozen?: boolean;
  /** Whether local game room audio feedback is muted */
  isMuted?: boolean;
  /** Client ID of the player who last played a card */
  lastPlayedBy?: number | null;
  onPlayCard?: (cardId: string, chosenColor?: CardColor, swapTargetId?: number) => void;
  /** Handler for drawing a card */
  onDrawCard?: () => void;
  /** Whether drawing is allowed (Force Play rule) */
  canDraw?: boolean;
  /** Function to check if a card can be played */
  canPlayCard?: (card: Card) => boolean;
  chatMessages?: ChatMessage[];
  onSendMessage?: (text: string) => void;
  className?: string;
}

/**
 * Main game board layout container.
 * Arranges opponents at top, table center in middle, player's hand at bottom.
 */
export const GameBoard = ({
  settings = DEFAULT_SETTINGS,
  pendingDrawCount = 0,
  feedback = [],
  lastDrawBeforeRotationId,
  transfer,
  players,
  myClientId,
  hostId,
  currentTurn,
  direction,
  turnOrder,
  hand,
  discardPile,
  playerCardCounts,
  scores,
  scoreLimit = settings.scoreLimit,
  orphanHands = [],
  isFrozen = false,
  isMuted = false,
  lastPlayedBy = null,
  onPlayCard,
  onDrawCard,
  canDraw = true,
  canPlayCard,
  chatMessages = [],
  onSendMessage,
  className,
}: GameBoardProps) => {
  const [selectedWildCard, setSelectedWildCard] = useState<Card | null>(null);
  const [selection, setSelection] = useState<{ cardId: string; targets: number[] } | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const avatars = useRef(new Map<number, HTMLDivElement>());
  const [pendingCards, setPendingCards] = useState(0);
  const registerAvatar = (id: number, node: HTMLDivElement | null) => {
    if (node) avatars.current.set(id, node);
    else avatars.current.delete(id);
  };

  // Get disconnected player IDs from orphan hands
  const disconnectedIds = orphanHands.map((o) => o.originalClientId);
  const playerNumbers = new Map(turnOrder.map((clientId, index) => [clientId, index + 1]));

  // Filter out self from opponents
  const opponents = players
    .filter((p) => p.clientId !== myClientId)
    .map((p) => ({
      clientId: p.clientId,
      name: p.name,
      avatar: p.avatar || '🎮',
      cardCount: playerCardCounts[p.clientId] || 0,
      playerNumber: playerNumbers.get(p.clientId),
      isHost: typeof hostId === 'number' && p.clientId === hostId,
      isDisconnected: disconnectedIds.includes(p.clientId),
    }));

  const isMyTurn = myClientId !== null && currentTurn === myClientId && !isFrozen;
  const lastSkip = feedback.findLast(event => event.recipient === myClientId && event.cause !== 'draw');
  // A peer can receive draws on both sides of a rotation in a single update.
  const lastPreRotationIndex = feedback.findIndex(event => event.id === lastDrawBeforeRotationId);
  const choices = settings.sevenSwap ? getSwapChoices(opponents) : [];
  const selectedSeven = selection && hand.find(card => card.id === selection.cardId);
  // A replacement in the same seat must never inherit an open choice.
  const canSwap = selection && selectedSeven && isMyTurn && canPlayCard?.(selectedSeven) &&
    requiresSwapTarget(selectedSeven, hand.length, settings.sevenSwap) &&
    selection.targets.length === choices.length &&
    choices.every((choice, index) => choice.clientId === selection.targets[index]);
  if (selection && !canSwap) setSelection(null);

  const handleSwap = (targetId: number) => {
    if (canSwap && selection.targets.includes(targetId)) {
      onPlayCard?.(selection.cardId, undefined, targetId);
    }
    setSelection(null);
  };

  // Handle card click
  const handleCardClick = (card: Card) => {
    if (!isMyTurn || !onPlayCard || !canPlayCard) return;

    // Check if card is playable
    if (!canPlayCard(card)) return;

    // Wild cards need color selection
    if (isWildCard(card)) {
      setSelectedWildCard(card);
      return;
    }

    if (requiresSwapTarget(card, hand.length, settings.sevenSwap)) {
      setSelection({ cardId: card.id, targets: choices.map(choice => choice.clientId) });
      return;
    }

    onPlayCard(card.id);
  };

  // Handle wild color selection
  const handleColorSelect = (color: CardColor) => {
    if (isMyTurn && selectedWildCard && onPlayCard && canPlayCard?.(selectedWildCard)) {
      onPlayCard(selectedWildCard.id, color);
    }
    setSelectedWildCard(null);
  };

  // Handle modal cancel
  const handleColorCancel = () => {
    setSelectedWildCard(null);
  };

  return (
    <div
      className={cn(
        'flex flex-col flex-1 min-h-0',
        isFrozen && 'pointer-events-none opacity-75',
        className
      )}
    >
      {/* Keep scrolling above the fixed hand, turn label, and desktop chat. */}
      <div className={cn(
        'flex flex-1 flex-col min-h-0',
        settings.zeroSwap ? ['mb-52', onSendMessage && 'md:mb-76'] : ['mb-46', onSendMessage ? 'md:mb-70' : 'md:mb-52']
      )}>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <OpponentRow
            className={settings.zeroSwap ? chatStyles.rotationRow : undefined}
            registerAvatar={registerAvatar}
            opponents={opponents}
            currentTurn={currentTurn}
            scores={scores}
            scoreLimit={scoreLimit}
            isMuted={isMuted}
            chatMessages={chatMessages}
          />
          <PlayDirectionIndicator direction={direction} />

          <div className="mt-4 flex grow shrink-0 items-center justify-center md:mt-7 shallow-board:mt-4">
            <TableCenter
              pendingDrawCount={pendingDrawCount}
              deckRef={deckRef}
              discardPile={discardPile}
              isMyTurn={isMyTurn}
              canDraw={canDraw}
              onDrawCard={onDrawCard}
              lastPlayedBy={lastPlayedBy}
              myClientId={myClientId}
            />
          </div>
        </div>
        <BoardSettings settings={settings} />
      </div>

      {/* Player's hand - now fixed positioned in PlayerHand component */}
      <PlayerHand
        handRef={handRef}
        pendingCards={pendingCards}
        skipId={lastSkip?.id}
        transfer={transfer}
        reserveTransferSpace={settings.zeroSwap}
        cards={hand}
        playerNumber={myClientId !== null ? playerNumbers.get(myClientId) : undefined}
        isMyTurn={isMyTurn}
        onCardClick={handleCardClick}
        canPlayCard={canPlayCard}
        score={myClientId !== null ? scores?.[myClientId] : undefined}
        showScore={scoreLimit !== null && scoreLimit !== undefined}
        onSendMessage={onSendMessage}
      >
        {feedback.map((event, index) => event.count > 0 && playerNumbers.has(event.recipient) && (
          <DrawTrail
            key={event.id}
            event={event}
            local={event.recipient === myClientId}
            firstCardId={hand[0]?.id}
            reveal={isMyTurn || isFrozen || index <= lastPreRotationIndex}
            setPendingCards={setPendingCards}
            deckRef={deckRef}
            handRef={handRef}
            avatars={avatars}
          />
        ))}
      </PlayerHand>

      <div role="status" aria-label="Card actions" aria-relevant="additions" className="sr-only">
        {transfer && <span key={transfer.id}>You passed your hand to {transfer.recipientName}.</span>}
        {feedback.map(event => {
          const name = event.recipient === myClientId ? 'You' : opponents.find(p => p.clientId === event.recipient)?.name;
          const draw = event.count ? ` drew ${event.count} ${event.count === 1 ? 'card' : 'cards'}` : '';
          const skip = event.cause === 'draw' ? '' : `${draw ? ' and' : ''} missed a turn`;
          return <span key={event.id}>{name ?? 'A player'}{draw}{skip}.</span>;
        })}
      </div>

      {settings.sevenSwap && (
        <SwapTargetModal
          isOpen={Boolean(canSwap)}
          choices={choices}
          onSelect={handleSwap}
          onCancel={() => setSelection(null)}
        />
      )}

      <WildColorModal
        isOpen={selectedWildCard !== null}
        onSelect={handleColorSelect}
        onCancel={handleColorCancel}
      />
    </div>
  );
};
