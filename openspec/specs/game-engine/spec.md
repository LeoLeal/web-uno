# Spec: Game Engine

## Purpose

Core game state management for Uno: deck creation, shuffling, dealing hands, and turn order initialization.

## Requirements

### Requirement: Deck Creation

The system SHALL create a standard 108-card Uno deck with the correct card distribution.

#### Scenario: Deck composition

- **WHEN** the game is initialized
- **THEN** the deck contains:
  - 76 number cards (0-9 in 4 colors, one 0 per color, two of 1-9 per color)
  - 24 action cards (Skip, Reverse, Draw Two: 2 each per color)
  - 8 wild cards (4 Wild, 4 Wild Draw Four)

### Requirement: Deck Shuffling

The system SHALL shuffle the deck randomly before dealing.

#### Scenario: Shuffled deck

- **WHEN** the game starts
- **THEN** the deck order is randomized using Fisher-Yates shuffle
- **AND** each game produces a different card order

### Requirement: Hand Dealing

The system SHALL deal the configured number of cards to each player when the game starts.

#### Scenario: Initial deal

- **WHEN** the host starts the game with N players and starting hand size H
- **THEN** the host removes H×N cards from the deck
- **AND** each player receives exactly H cards
- **AND** the remaining deck size is 108 - (H×N) - 1 (minus the first discard)

#### Scenario: Host deals to all players

- **WHEN** the host deals cards
- **THEN** all players' hands (including the host's own) are written to the Yjs `dealtHands` map
- **AND** each entry is keyed by `String(clientId)`
- **AND** all hand entries are written in a single Yjs transaction

### Requirement: First Card Flip

The system SHALL flip the top card of the deck to start the discard pile.

#### Scenario: Normal first card

- **WHEN** the top card is a number card or action card
- **THEN** that card becomes the first card of the discard pile

#### Scenario: Wild Draw Four as first card

- **WHEN** the top card is a Wild Draw Four
- **THEN** the card is returned to the deck
- **AND** the deck is reshuffled
- **AND** a new top card is drawn

#### Scenario: Regular Wild as first card

- **WHEN** the top card is a regular Wild (not Wild Draw Four)
- **THEN** that card becomes the first card of the discard pile
- **AND** the wild card is treated as having no active color

> **Note:** Color assignment for a wild first card is out of scope for this change. The first player will set the color when they play (future change).

### Requirement: Turn Order Initialization

The system SHALL establish a turn order based on connected players.

#### Scenario: Turn order set

- **WHEN** the game starts
- **THEN** turn order is set based on the lobby player list order
- **AND** the first player in the list takes the first turn
- **AND** play direction is set to clockwise (forward)

### Requirement: Host-Only Deck State

The system SHALL store the deck only in the host's memory, never in shared state.

#### Scenario: Deck privacy

- **WHEN** any peer inspects the shared Yjs state
- **THEN** they cannot see the deck contents or order
- **THEN** only the top of the discard pile is visible

#### Scenario: Deck persists through gameplay
- **WHEN** the game is in PLAYING status
- **THEN** the host's in-memory deck is used for all draw operations
- **AND** the deck count decreases as cards are drawn
- **AND** the deck is replenished by reshuffling the discard pile when empty

### Requirement: Host action processing loop

The system SHALL observe the Yjs `actionsMap` and process player actions when the host is running the game engine.

#### Scenario: Host registers observer on game start
- **WHEN** the game transitions to `PLAYING` status and the current player is the host
- **THEN** the host registers an observer on the `actionsMap` Yjs map
- **AND** the observer fires whenever any player writes an action

#### Scenario: Host processes one action at a time
- **WHEN** the host's observer detects a new action
- **THEN** the host reads the action, validates it, and either executes or rejects it
- **AND** the action is cleared from `actionsMap` after processing

#### Scenario: Host ignores actions during non-playing statuses
- **WHEN** the host's observer fires and the game status is `ROUND_ENDED`, `ENDED`, or `PAUSED_WAITING_PLAYER`
- **THEN** the host does not process the action

### Requirement: Round initialization

The system SHALL support starting a new round in a multi-round game, resetting transient state while preserving persistent state.

#### Scenario: New round resets deck and hands
- **WHEN** the host triggers a new round during `ROUND_ENDED` status
- **THEN** a new 108-card deck is created and shuffled
- **AND** cards are dealt to all players in `lockedPlayers` using the configured `startingHandSize`
- **AND** a first card is flipped for the discard pile (with Wild Draw Four reshuffle rule)
- **AND** first-card effects are applied (Skip, Reverse, Draw Two, Wild)

#### Scenario: New round preserves multi-round state
- **WHEN** the host initializes a new round
- **THEN** `turnOrder` is preserved (same players in same order)
- **AND** `lockedPlayers` is preserved
- **AND** `scores` is preserved (not reset)
- **AND** `currentRound` is incremented by 1

#### Scenario: New round resets transient state
- **WHEN** the host initializes a new round
- **THEN** `discardPile` is set to the new first card
- **AND** `playerCardCounts` is reset to the configured `startingHandSize` for each player
- **AND** `direction` is reset to `1` (clockwise) before first-card effects
- **AND** `orphanHands` is set to an empty array
- **AND** `actionsMap` is cleared
- **AND** the host's in-memory deck is replaced with the new deck

#### Scenario: New round rotates starting player
- **WHEN** the host initializes round N
- **THEN** `currentTurn` is set to `turnOrder[(N - 1) % turnOrder.length]` before first-card effects
- **AND** first-card effects may modify the starting player (e.g., Skip skips them)

#### Scenario: New round transitions to PLAYING
- **WHEN** all round initialization is complete
- **THEN** `gameStateMap.status` is set to `PLAYING`
- **AND** all state changes are written in a single Yjs transaction

### Requirement: Host manages all hand mutations

The system SHALL have the host as the sole writer of player hands during gameplay.

#### Scenario: Card removal on play
- **WHEN** a card play is validated and executed
- **THEN** the host removes the card from the player's entry in `dealtHandsMap`
- **AND** the host writes the updated hand array in the same transaction

#### Scenario: Card addition on draw
- **WHEN** a draw action is executed (player draw or forced draw from action cards)
- **THEN** the host adds the card(s) to the target player's entry in `dealtHandsMap`
- **AND** the host writes the updated hand array in the same transaction

### Requirement: Host manages deck during gameplay

The system SHALL have the host manage the in-memory deck for all draw operations during gameplay.

#### Scenario: Cards drawn from deck
- **WHEN** any draw operation occurs (player draw, Draw Two, Wild Draw Four)
- **THEN** cards are popped from the host's in-memory `deckRef`
- **AND** the deck is never exposed to shared Yjs state

#### Scenario: Deck reshuffle from discard
- **WHEN** the deck is empty and a draw is needed
- **THEN** the host takes all discard pile cards except the top card
- **AND** shuffles them using Fisher-Yates
- **AND** uses the shuffled cards as the new deck

### Requirement: Host updates game state atomically

The system SHALL wrap all game state changes from a single action in one Yjs transaction.

#### Scenario: Play card transaction
- **WHEN** the host executes a card play
- **THEN** the following are updated in a single `doc.transact()`:
  - Player's hand in `dealtHandsMap`
  - Discard pile in `gameStateMap`
  - `playerCardCounts` in `gameStateMap`
  - `currentTurn` in `gameStateMap` unless the play wins
  - `direction` in `gameStateMap` (if Reverse)
  - Pending total if the play starts, extends or settles a stack
  - Target player's hand in `dealtHandsMap` and card count in `playerCardCounts` if a penalty is dealt
  - Public outcome for any resolved effect
  - `status`, `winner` and applicable scores in `gameStateMap` (if win detected)
  - Player's action in `actionsMap` (cleared to null)

### Requirement: First discard card effects

The system SHALL apply the appropriate effect when the first card flipped from the deck is an action or wild card. Wild Draw Four is the only card that triggers a reshuffle. The designated starter is first in turn order for game start and rotates for subsequent rounds.

#### Scenario: First card is a number card
- **WHEN** the first card flipped from the deck is a number card (0-9)
- **THEN** no special effect is applied
- **AND** the designated starter takes their turn with direction `1`

#### Scenario: First card is a Skip
- **WHEN** the first card flipped from the deck is a Skip card
- **THEN** the designated starter is skipped
- **AND** the turn starts with the following player in `turnOrder`

#### Scenario: First card is a Reverse
- **WHEN** the first card flipped from the deck is a Reverse card
- **THEN** the direction is set to `-1` (counter-clockwise)
- **AND** the turn starts with the player preceding the designated starter, wrapping to the last player for the first round

#### Scenario: First card is a Draw Two
- **WHEN** the first card flipped from the deck is a Draw Two with stacking disabled
- **THEN** the designated starter is dealt 2 cards from the deck
- **AND** the starter's card count is incremented by 2
- **AND** the starter's turn is skipped
- **AND** the turn starts with the following player in `turnOrder`

#### Scenario: Opening Draw Two with a response turn
- **WHEN** a game or subsequent round opens with a Draw Two and stacking is enabled
- **AND** Force Play is off or the designated starter has a +2 or +4
- **THEN** the designated starter faces a pending total of two with their original hand
- **AND** no player is skipped and no draw outcome is published until settlement

#### Scenario: Unavoidable opening Draw Two
- **WHEN** a game or subsequent round opens with a Draw Two, both rules are enabled and the designated starter has neither a +2 nor a +4
- **THEN** the host deals the opening penalty automatically and starts play with the following player
- **AND** the host publishes one opening outcome with no initiator and leaves no pending total

#### Scenario: First card is a Wild
- **WHEN** the first card flipped from the deck is a Wild card
- **THEN** the card remains on the discard pile with no color assigned
- **AND** the first player may play any card (null active color means any color matches)

#### Scenario: First card is a Wild Draw Four
- **WHEN** the first card flipped from the deck is a Wild Draw Four
- **THEN** the card is returned to the deck
- **AND** the deck is reshuffled
- **AND** a new card is flipped from the deck
- **AND** this process repeats until the first card is not a Wild Draw Four

### Requirement: Forced draw with insufficient deck

The system SHALL deal as many cards as available when a forced draw cannot be fully fulfilled.

#### Scenario: Forced draw with partially exhausted deck
- **WHEN** a Draw Two or Wild Draw Four effect requires dealing cards
- **AND** the deck has fewer cards than required even after reshuffling the discard pile
- **THEN** the host deals as many cards as are available from the deck
- **AND** the target player's card count is incremented by the number of cards actually dealt
- **AND** the target player's turn is still skipped

### Requirement: Public draw and skip outcomes

The host SHALL share a uniquely identified outcome for each resolved voluntary draw, Draw Two, Wild Draw Four or Skip with the corresponding game update. The outcome MUST identify the cause, affected player, initiating player if applicable, and actual number of cards drawn. It MUST omit drawn card identities, faces and deck contents.

#### Scenario: Voluntary draw
- **WHEN** the host deals one card for an accepted voluntary draw
- **THEN** all connected players receive a voluntary draw outcome identifying the drawer and a count of one

#### Scenario: Played draw penalty
- **WHEN** the host applies a Draw Two or Wild Draw Four
- **THEN** the outcome identifies the player who played it and the player who lost their turn in the current direction
- **AND** the count equals the number of cards dealt, even if fewer than requested were available

#### Scenario: Skip without a draw
- **WHEN** the host applies a Skip
- **THEN** the outcome identifies the next player in the current direction as the skipped player and reports zero cards drawn

#### Scenario: Opening card
- **WHEN** the first discard of a game or round applies a Draw Two or Skip
- **THEN** the outcome identifies the affected starting player and has no initiating player
- **AND** the count includes only cards drawn by the opening effect

#### Scenario: Separate consecutive draws
- **WHEN** two draws resolve in quick succession
- **THEN** connected players can distinguish both outcomes in order, even if both have the same recipient and count

#### Scenario: Unrelated updates
- **WHEN** the host deals starting hands, transfers a hand, rejects an action or applies Reverse
- **THEN** that operation produces no draw or skip outcome

### Requirement: Shared pending penalty

All players SHALL observe the same pending total, top discard and current respondent. With Force Play off, the pending state MUST be independent of hand eligibility. With both rules on, the host MUST check for an equal-or-higher reply before assigning a response turn.

#### Scenario: Recheck after each draw card
- **WHEN** both rules are enabled and A plays a nonfinal +2, B has a +4 and C has only a +2 as a draw card
- **THEN** the host waits for B to stack
- **AND** when B plays the +4 and retains cards, the host automatically deals the six-card penalty to C in the same update as B's play
- **AND** peers observe no intermediate turn for C, no outstanding penalty and only one draw outcome

#### Scenario: Pause and resume
- **WHEN** a game pauses with a pending penalty
- **THEN** nobody can resolve or extend it during the pause
- **AND** a replacement taking the same hand inherits the pending total
- **AND** if removal changes the recipient, the host applies the stacking response rules to the new recipient on resume
- **AND** reconnecting alone never repeats a resolved draw

#### Scenario: Clean start and end
- **WHEN** a game ends or a new game or round starts
- **THEN** any previous pending total is cleared
- **AND** only an enabled opening +2 can establish an initial penalty

### Requirement: Single outcome for a settled stack

The host SHALL publish exactly one penalty outcome per settlement, including totals above four, together with the actual hand, count, turn and pending-total updates. Unresolved plays MUST produce no draw or skip outcome.

#### Scenario: Mixed stack
- **WHEN** A plays +2, B responds with +4 and C draws the penalty manually or automatically with six cards available
- **THEN** all peers receive one Wild Draw Four penalty outcome with B as initiator, C as recipient and count six
- **AND** the outcome contains no drawn card identities or information about unused replies

#### Scenario: Opening penalty accepted directly
- **WHEN** the starter accepts an opening +2 without stacking
- **THEN** the outcome identifies the starter as recipient and has no initiating player

#### Scenario: Insufficient cards
- **WHEN** fewer cards remain after reshuffling than the pending total
- **THEN** the outcome records only the actual count dealt, including zero
- **AND** no residual penalty carries forward

### Requirement: Atomic Seven Swap resolution

The host SHALL remove the selected seven from the actor's hand and place it on the discard pile before exchanging the remaining hand with the target's hand. Peers MUST receive all effects of this play atomically.

#### Scenario: Observe a complete exchange

- **WHEN** the host accepts a non-final seven with a valid mandatory swap
- **THEN** the discard, identity of the player who played it, both hands, both final counts, next turn, swap outcome and cleared action are committed together
- **AND** no peer observes a partial exchange or an intermediate turn
- **AND** every original card ID from the two hands occurs exactly once across the two resulting hands and the new discard

### Requirement: Atomic Zero Swap resolution

The host SHALL commit the discard, player who played it, all rotated hands and their final counts, next turn, one rotation outcome and cleared action together.

#### Scenario: Complete rotation across peers

- **WHEN** the host accepts an enabled non-final zero from the host or a guest
- **THEN** every peer observes the complete result without a partial hand transfer or intermediate turn
- **AND** each participating card ID occurs exactly once across the resulting hands and the new discard
- **AND** each count equals the size of the hand received by that player

### Requirement: Public swap outcomes

The host SHALL publish one uniquely identified outcome per successful swap. Seven Swap outcomes identify the initiator and chosen target. Zero Swap outcomes identify the initiator and each giver's recipient by ID and recipient display name at the time of rotation. Outcomes MUST omit card identities, faces and hand contents. A swap MUST produce no draw or skip outcome.

#### Scenario: Distinct swaps despite equal counts

- **WHEN** consecutive plays produce two swaps, including a swap where both hands have equal size after the discard
- **THEN** live peers can distinguish both exchanges in order even if the updates arrive together
- **AND** only successful swaps produce these outcomes

#### Scenario: Recipients reflect the confirmed rotation

- **WHEN** a rotation is followed by a direction change, a player replacement or a Seven Swap before feedback arrives
- **THEN** peers can identify every original giver and recipient for that rotation independently of the later changes
- **AND** a two-player rotation is distinguishable from a Seven Swap between the same two players

#### Scenario: New game or round

- **WHEN** a game or round begins after a previous exchange
- **THEN** the previous swap history is cleared and dealing creates no swap outcome
