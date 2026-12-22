/**
 * Host-only game engine hook.
 * Manages deck creation, shuffling, dealing, and Yjs shared state updates.
 * Only the host should call initializeGame(); guests observe state via useGameState.
 *
 * Hands are distributed via a Yjs Y.Map ('dealtHands') keyed by clientId.
 * Each player reads only their own entry from this map.
 */

import { useCallback, useRef, useEffect } from 'react';
import { useGame } from '@/components/providers/GameProvider';
import { CARD_COLORS, Card, isWildDrawFour, PlayerAction, isWildCard, isCardPlayable, hasPlayableCard, requiresSwapTarget } from '@/lib/game/cards';
import type { LockedPlayer, OrphanHand } from '@/hooks/useGameState';
import { dealCards, nextSeat, passPenalty, settlePenalty } from '@/lib/game/penalties';
import { createDeck, shuffle } from '@/lib/game/deck';
import { recordOutcome } from '@/lib/game/drawOutcomes';
import { recordSwapOutcome } from '@/lib/game/swapOutcomes';
import { prepareRotation } from '@/lib/game/zeroSwap';
import { Player } from '@/hooks/useRoom';
import { calculateHandPoints } from '@/lib/game/scoring';
import { MIN_PLAYERS, MAX_PLAYERS } from '@/lib/game/constants';
import type * as Y from 'yjs';

interface UseGameEngineOptions {
  /** Current player list from the room */
  players: Player[];
  /** Mandatory swaps require live presence at the time the host processes the action. */
  isPlayerConnected?: (clientId: number) => boolean;
  /** My own client ID */
  myClientId: number | null;
  /** Starting hand size from game settings */
  startingHandSize: number;
  /** Whether this client is the host */
  isHost: boolean;
  /** Score limit for multi-round games (null = single round) */
  scoreLimit: number | null;
  /** Whether Force Play house rule is enabled */
  forcePlay?: boolean;
  drawStacking?: boolean;
  zeroSwap?: boolean;
  sevenSwap?: boolean;
}

interface UseGameEngineReturn {
  /** Initialize the game: create deck, deal hands, set first card, update Yjs state */
  initializeGame: () => void;
  /** Initialize a new round in a multi-round game */
  initializeRound: () => void;
  /** Reference to the deck (host-only, used for reshuffling orphan cards) */
  deckRef: React.RefObject<Card[]>;
}

export const useGameEngine = ({
  players,
  isPlayerConnected,
  myClientId,
  startingHandSize,
  isHost,
  scoreLimit,
  forcePlay = false,
  drawStacking = false,
  zeroSwap = false,
  sevenSwap = false,
}: UseGameEngineOptions): UseGameEngineReturn => {
  const { doc } = useGame();
  // Host keeps the deck in memory only — never in shared state
  const deckRef = useRef<Card[]>([]);

  /**
   * Helper: Prepare a new deck, deal cards, and select first card.
   * Returns deck, hands, card counts, and first card.
   */
  const prepareDeckAndDeal = useCallback((playerList: Array<{ clientId: number; name: string }>) => {
    const deck = createDeck();
    shuffle(deck);

    const playerCardCounts: Record<number, number> = {};
    const hands: Record<string, Card[]> = {};

    for (const player of playerList) {
      const hand = deck.splice(0, startingHandSize);
      playerCardCounts[player.clientId] = hand.length;
      hands[String(player.clientId)] = hand;
    }

    // Flip first card (reshuffle Wild Draw 4)
    let firstCard = deck.shift()!;
    while (isWildDrawFour(firstCard)) {
      deck.push(firstCard);
      shuffle(deck);
      firstCard = deck.shift()!;
    }

    return { deck, hands, playerCardCounts, firstCard };
  }, [startingHandSize]);

  const applyFirstCardEffects = useCallback((first: Card, starter: number, order: number[]): void => {
    if (!doc) return;
    const state = doc.getMap('gameState');
    state.set('drawOutcomes', []);
    state.set('swapOutcomes', []);
    state.set('pendingDrawCount', 0);
    state.set('lastPlayedBy', null);
    const direction = first.symbol === 'reverse' ? -1 : 1;
    state.set('direction', direction);
    if (first.symbol === 'draw2') {
      if (drawStacking) passPenalty(doc, deckRef.current, starter, 2, forcePlay);
      else settlePenalty(doc, deckRef.current, starter, 2);
      return;
    }
    if (first.symbol === 'skip') {
      recordOutcome(state, { cause: 'skip', initiator: null, recipient: starter, count: 0 });
    }
    const advance = first.symbol === 'skip' || first.symbol === 'reverse';
    state.set('currentTurn', advance ? nextSeat(order, starter, direction) : starter);
  }, [doc, drawStacking, forcePlay]);

  const initializeGame = useCallback(() => {
    if (!doc || !myClientId || players.length < MIN_PLAYERS) return;
    
    // Defensive check: log warning if MAX_PLAYERS exceeded
    if (players.length > MAX_PLAYERS) {
      console.warn(`Game has ${players.length} players, exceeding MAX_PLAYERS (${MAX_PLAYERS})`);
    }

    // 1. Determine turn order from current player list order
    const turnOrder = players.map((p) => p.clientId);

    // 2. Build locked players list
    const lockedPlayers = players.map((p) => ({
      clientId: p.clientId,
      name: p.name,
    }));

    // 3. Prepare deck and deal cards
    const { deck, hands, playerCardCounts, firstCard } = prepareDeckAndDeal(lockedPlayers);
    deckRef.current = deck;

    // 4. Publish the deal and opening effects together
    const gameStateMap = doc.getMap('gameState');
    const dealtHandsMap = doc.getMap('dealtHands');
    const actionsMap = doc.getMap('actions');

    doc.transact(() => {
      gameStateMap.set('status', 'PLAYING');
      gameStateMap.set('discardPile', [firstCard]);
      gameStateMap.set('playerCardCounts', playerCardCounts);
      gameStateMap.set('turnOrder', turnOrder);
      gameStateMap.set('lockedPlayers', lockedPlayers);

      // Initialize multi-round game state
      if (scoreLimit !== null) {
        const initialScores: Record<number, number> = {};
        for (const player of players) {
          initialScores[player.clientId] = 0;
        }
        gameStateMap.set('scores', initialScores);
        gameStateMap.set('currentRound', 1);
      }

      // Distribute hands via Yjs (each player reads only their own key)
      for (const [clientId, hand] of Object.entries(hands)) {
        dealtHandsMap.set(clientId, hand);
      }

      applyFirstCardEffects(firstCard, turnOrder[0], turnOrder);
      actionsMap.clear();
    });
  }, [doc, myClientId, players, scoreLimit, prepareDeckAndDeal, applyFirstCardEffects]);

  const initializeRound = useCallback(() => {
    if (!doc || !myClientId) return;

    const gameStateMap = doc.getMap('gameState');
    const dealtHandsMap = doc.getMap('dealtHands');
    const actionsMap = doc.getMap('actions');

    // 1. Read preserved multi-round state
    const turnOrder = (gameStateMap.get('turnOrder') as number[]) || [];
    const lockedPlayers = (gameStateMap.get('lockedPlayers') as Array<{ clientId: number; name: string }>) || [];
    const currentRound = (gameStateMap.get('currentRound') as number) || 1;

    if (turnOrder.length < MIN_PLAYERS || lockedPlayers.length < MIN_PLAYERS) return;

    // 2. Prepare deck and deal cards
    const { deck, hands, playerCardCounts, firstCard } = prepareDeckAndDeal(lockedPlayers);
    deckRef.current = deck;

    // 3. Calculate starting player with rotation
    const newRound = currentRound + 1;
    const startingPlayerIndex = currentRound % turnOrder.length;
    const baseStartingPlayer = turnOrder[startingPlayerIndex];

    // 4. Publish the deal and opening effects together
    doc.transact(() => {
      gameStateMap.set('status', 'PLAYING');
      gameStateMap.set('discardPile', [firstCard]);
      gameStateMap.set('playerCardCounts', playerCardCounts);
      gameStateMap.set('currentRound', newRound);
      gameStateMap.set('orphanHands', []); // Clear orphan hands
      // turnOrder and lockedPlayers are preserved (not modified)
      // scores are preserved (not modified)

      // Distribute hands via Yjs
      for (const [clientId, hand] of Object.entries(hands)) {
        dealtHandsMap.set(clientId, hand);
      }

      applyFirstCardEffects(firstCard, baseStartingPlayer, turnOrder);
      actionsMap.clear();
    });
  }, [doc, myClientId, prepareDeckAndDeal, applyFirstCardEffects]);

  // Action processing loop (host only)
  useEffect(() => {
    if (!doc || !myClientId || !isHost) return;

    const actionsMap = doc.getMap('actions');
    const gameStateMap = doc.getMap('gameState');
    const dealtHandsMap = doc.getMap('dealtHands');

    // Action observer
    const observer = (event: Y.YMapEvent<unknown>) => {
      event.keysChanged.forEach((clientIdStr) => {
        const action = actionsMap.get(clientIdStr) as PlayerAction | null;
        if (action == null) return; // Cleared or deleted entry

        const clientId = Number(clientIdStr);
        const currentTurn = gameStateMap.get('currentTurn') as number;
        const turnOrder = (gameStateMap.get('turnOrder') as number[]) || [];
        const direction = (gameStateMap.get('direction') as number) || 1;
        const discardPile = (gameStateMap.get('discardPile') as Card[]) || [];
        const playerCardCounts = (gameStateMap.get('playerCardCounts') as Record<number, number>) || {};

        // Validation: Turn check
        if (gameStateMap.get('status') !== 'PLAYING' || clientId !== currentTurn) {
          actionsMap.set(clientIdStr, null);
          return;
        }

        const playerHand = (dealtHandsMap.get(clientIdStr) as Card[]) || [];
        const pending = drawStacking ? (gameStateMap.get('pendingDrawCount') as number) || 0 : 0;

        if (action.type === 'PLAY_CARD') {
          // Validation: Card ownership
          const card = playerHand.find((c) => c.id === action.cardId);
          if (!card) {
            actionsMap.set(clientIdStr, null);
            return;
          }

          // Validation: Playability
          const topDiscard = discardPile[discardPile.length - 1];
          if (!isCardPlayable(card, topDiscard, pending)) {
            actionsMap.set(clientIdStr, null);
            return;
          }

          // Validation: Wild card needs chosenColor
          if (isWildCard(card) && (!action.chosenColor || !CARD_COLORS.includes(action.chosenColor))) {
            actionsMap.set(clientIdStr, null);
            return;
          }

          let swap: { target: number; hand: Card[] } | undefined;
          if (requiresSwapTarget(card, playerHand.length, sevenSwap)) {
            const target = action.swapTargetId;
            const orphans = (gameStateMap.get('orphanHands') as OrphanHand[] | undefined) ?? [];
            if (target === undefined || !Number.isSafeInteger(target) || target < 0 || target === clientId ||
                !turnOrder.includes(target) || !isPlayerConnected?.(target) ||
                orphans.some(orphan => orphan.originalClientId === target)) {
              actionsMap.set(clientIdStr, null);
              return;
            }
            const hand = dealtHandsMap.get(String(target));
            if (!Array.isArray(hand) || !hand.length) {
              actionsMap.set(clientIdStr, null);
              return;
            }
            swap = { target, hand };
          }

          const newHand = playerHand.filter(c => c.id !== card.id);
          let rotation: ReturnType<typeof prepareRotation>;
          if (zeroSwap === true && card.symbol === '0' && newHand.length > 0) {
            const orphans = (gameStateMap.get('orphanHands') as OrphanHand[] | undefined) ?? [];
            rotation = prepareRotation({
              turnOrder, direction, actor: clientId, remaining: newHand,
              players: (gameStateMap.get('lockedPlayers') as LockedPlayer[] | undefined) ?? [],
              getHand: id => dealtHandsMap.get(String(id)),
              isConnected: id => !!isPlayerConnected?.(id) && !orphans.some(o => o.originalClientId === id),
            });
            if (!rotation) {
              actionsMap.set(clientIdStr, null);
              return;
            }
          }

          // Execute PLAY_CARD
          doc.transact(() => {
            // Track who played the card
            gameStateMap.set('lastPlayedBy', clientId);

            // Mutate wild card color if chosen
            const playedCard: Card = { ...card };
            if (isWildCard(card) && action.chosenColor) {
              playedCard.color = action.chosenColor;
            }

            // Add to discard pile
            const newDiscardPile = [...discardPile, playedCard];
            gameStateMap.set('discardPile', newDiscardPile);

            if (rotation) {
              const counts = { ...playerCardCounts };
              rotation.hands.forEach((hand, id) => {
                dealtHandsMap.set(String(id), hand);
                counts[id] = hand.length;
              });
              gameStateMap.set('playerCardCounts', counts);
              recordSwapOutcome(gameStateMap, clientId, rotation.transfers);
            } else if (!swap) {
              dealtHandsMap.set(clientIdStr, newHand);
              gameStateMap.set('playerCardCounts', { ...playerCardCounts, [clientId]: newHand.length });
            }
            actionsMap.set(clientIdStr, null);
            const recipient = nextSeat(turnOrder, currentTurn, direction);
            const cause = playedCard.symbol;
            const penalty = cause === 'draw2' ? 2 : cause === 'wild-draw4' ? 4 : 0;
            // Check for win
            if (newHand.length === 0) {
              if (drawStacking && penalty) {
                settlePenalty(doc, deckRef.current, recipient, pending + penalty, true);
              }
              if (scoreLimit === null) {
                // Single-round game: end immediately
                gameStateMap.set('status', 'ENDED');
                gameStateMap.set('winner', clientId);
                gameStateMap.set('endType', 'WIN');
              } else {
                // Multi-round game: calculate round score
                let roundPoints = 0;

                // Sum points from all opponents' hands
                for (const playerId of turnOrder) {
                  if (playerId === clientId) continue; // Skip winner
                  const opponentHand = (dealtHandsMap.get(String(playerId)) as Card[]) || [];
                  roundPoints += calculateHandPoints(opponentHand);
                }

                // Include orphan hands in scoring
                const orphanHands = (gameStateMap.get('orphanHands') as Array<{ originalClientId: number; originalName: string; cards: Card[] }>) || [];
                for (const orphan of orphanHands) {
                  roundPoints += calculateHandPoints(orphan.cards);
                }

                // Update winner's cumulative score
                const scores = (gameStateMap.get('scores') as Record<number, number>) || {};
                const newScore = (scores[clientId] || 0) + roundPoints;
                gameStateMap.set('scores', { ...scores, [clientId]: newScore });
                gameStateMap.set('lastRoundPoints', roundPoints);

                // Check if score limit reached
                if (newScore >= scoreLimit) {
                  gameStateMap.set('status', 'ENDED');
                  gameStateMap.set('winner', clientId);
                  gameStateMap.set('endType', 'WIN');
                } else {
                  gameStateMap.set('status', 'ROUND_ENDED');
                  gameStateMap.set('winner', clientId);
                }
              }

              return; // Don't advance turn
            }

            // Apply card effects and advance turn
            if (swap) {
              dealtHandsMap.set(clientIdStr, swap.hand);
              dealtHandsMap.set(String(swap.target), newHand);
              gameStateMap.set('playerCardCounts', {
                ...playerCardCounts, [clientId]: swap.hand.length, [swap.target]: newHand.length,
              });
              recordSwapOutcome(gameStateMap, clientId, swap.target);
            }
            if (penalty) {
              const total = pending + penalty;
              if (drawStacking) passPenalty(doc, deckRef.current, recipient, total, forcePlay);
              else settlePenalty(doc, deckRef.current, recipient, total);
              return;
            }
            if (cause === 'skip') {
              recordOutcome(gameStateMap, { cause, recipient, initiator: clientId, count: 0 });
              gameStateMap.set('currentTurn', nextSeat(turnOrder, recipient, direction));
            } else if (cause === 'reverse') {
              gameStateMap.set('direction', -direction);
              // In two-player games Reverse acts as Skip.
              gameStateMap.set('currentTurn', turnOrder.length === 2 ? currentTurn : nextSeat(turnOrder, currentTurn, -direction));
            } else {
              gameStateMap.set('currentTurn', recipient);
            }
          });
        } else if (action.type === 'DRAW_CARD') {
          // Force Play rule: reject draw if player has a playable card
          if (forcePlay) {
            const topDiscard = discardPile[discardPile.length - 1] ?? null;
            if (hasPlayableCard(playerHand, topDiscard, pending)) {
              actionsMap.set(clientIdStr, null);
              return;
            }
          }

          // Execute DRAW_CARD
          doc.transact(() => {
            if (pending > 0) {
              settlePenalty(doc, deckRef.current, clientId, pending);
              actionsMap.set(clientIdStr, null);
              return;
            }
            const drawnCards = dealCards(gameStateMap, deckRef.current, 1);
            if (drawnCards.length) {
              recordOutcome(gameStateMap, { cause: 'draw', recipient: clientId, initiator: clientId, count: drawnCards.length });
            }
            const newHand = [...playerHand, ...drawnCards];
            dealtHandsMap.set(clientIdStr, newHand);

            // Update card count
            const newCounts = { ...playerCardCounts };
            newCounts[clientId] = newHand.length;
            gameStateMap.set('playerCardCounts', newCounts);

            // Advance turn
            const nextTurn = nextSeat(turnOrder, currentTurn, direction);
            gameStateMap.set('currentTurn', nextTurn);

            // Clear action
            actionsMap.set(clientIdStr, null);
          });
        } else {
          // Peers can send action types outside the local PlayerAction union.
          actionsMap.set(clientIdStr, null);
        }
      });
    };

    actionsMap.observe(observer);
    return () => actionsMap.unobserve(observer);
  }, [doc, myClientId, isHost, scoreLimit, forcePlay, drawStacking, zeroSwap, sevenSwap, isPlayerConnected]);

  return { initializeGame, initializeRound, deckRef };
};
