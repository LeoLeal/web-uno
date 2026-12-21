'use client';

import { useEffect, useRef } from 'react';
import { OpponentIndicator } from './OpponentIndicator';
import { cn } from '@/lib/utils';
import { getOpponentsWithUnoBubbleAppearance } from '@/lib/game/audioFeedback';
import { speakText } from '@/lib/audio/playback';
import type { ChatMessage } from '@/lib/websocket/ChatNetwork';

interface Opponent {
  clientId: number;
  name: string;
  avatar: string;
  cardCount: number;
  playerNumber?: number;
  isHost: boolean;
  isDisconnected?: boolean;
  score?: number;
}

interface OpponentRowProps {
  registerAvatar?: (id: number, node: HTMLDivElement | null) => void;
  opponents: Opponent[];
  currentTurn: number | null;
  scores?: Record<number, number>;
  scoreLimit?: number | null;
  isMuted?: boolean;
  chatMessages?: ChatMessage[];
  className?: string;
}

/**
 * Horizontal row of opponents positioned evenly at the top of the game area.
 */
export const OpponentRow = ({
  registerAvatar,
  opponents,
  currentTurn,
  scores,
  scoreLimit,
  isMuted = false,
  chatMessages = [],
  className,
}: OpponentRowProps) => {
  const showScore = scoreLimit !== null && scoreLimit !== undefined;
  const previousUnoVisibleByOpponentRef = useRef<Map<number, boolean>>(new Map());

  useEffect(() => {
    const appearances = getOpponentsWithUnoBubbleAppearance(opponents, previousUnoVisibleByOpponentRef.current);
    if (isMuted || appearances.length === 0) return;

    speakText('Uno!');
  }, [opponents, isMuted]);

  return (
    <div
      role="region"
      aria-label="Opponents"
      tabIndex={0}
      className={cn(
        'flex flex-wrap items-start justify-center gap-x-4 gap-y-6 md:gap-x-10',
        'min-h-30 overflow-y-auto mt-6 pt-8 pb-4 md:mt-0 md:pt-10',
        'compact-board:min-h-24 compact-board:gap-x-3 compact-board:pt-4',
        'shallow-board:min-h-10 shallow-board:py-1 shallow-board:gap-y-3',
        className
      )}
    >
      {opponents.map((opponent) => (
        <OpponentIndicator
          avatarRef={node => registerAvatar?.(opponent.clientId, node)}
          key={opponent.clientId}
          clientId={opponent.clientId}
          name={opponent.name}
          avatar={opponent.avatar}
          cardCount={opponent.cardCount}
          playerNumber={opponent.playerNumber}
          isCurrentTurn={currentTurn === opponent.clientId}
          isHost={opponent.isHost}
          isDisconnected={opponent.isDisconnected}
          score={scores?.[opponent.clientId]}
          showScore={showScore}
          chatMessages={chatMessages.filter(m => m.clientId === opponent.clientId)}
        />
      ))}
    </div>
  );
};
