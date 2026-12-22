# Spec: Gameplay Actions

## Purpose

Defines the action queue system for Uno gameplay - how players submit actions (play card, draw card) and how the host validates and executes them.

## Requirements

### Requirement: Player action types

The system SHALL define a `PlayerAction` discriminated union for all actions a player can submit.

#### Scenario: Play card action

- **WHEN** a player wants to play a card that requires no additional choice
- **THEN** they submit `{ type: 'PLAY_CARD', cardId: string }`
- **AND** `cardId` references a card in their hand

#### Scenario: Play wild card action with color

- **WHEN** a player wants to play a wild card
- **THEN** they submit `{ type: 'PLAY_CARD', cardId: string, chosenColor: CardColor }`
- **AND** `chosenColor` is one of `'red' | 'blue' | 'green' | 'yellow'`

#### Scenario: Play a seven with an opponent

- **WHEN** a player chooses an opponent for a mandatory Seven Swap
- **THEN** they submit `{ type: 'PLAY_CARD', cardId: string, swapTargetId: number }` once
- **AND** `swapTargetId` identifies that opponent by their current client ID

#### Scenario: Draw card action

- **WHEN** a player wants to draw a card from the deck
- **THEN** they submit `{ type: 'DRAW_CARD' }`

### Requirement: Actions map in Yjs document

The system SHALL store player actions in a Yjs shared map called `actionsMap`.

#### Scenario: Action map structure

- **WHEN** a player submits an action
- **THEN** the action is written to `actionsMap` keyed by `String(clientId)`
- **AND** each player can only write their own key

#### Scenario: Action cleared after processing

- **WHEN** the host processes an action (valid or invalid)
- **THEN** the host sets the player's `actionsMap` entry to `null`

### Requirement: Action submission hook

The system SHALL provide a `useGamePlay` hook for players to submit actions and perform local pre-validation.

#### Scenario: Submit action

- **WHEN** a player calls `submitAction(action)`
- **THEN** the action is written to `actionsMap[String(myClientId)]`

#### Scenario: Local card playability check

- **WHEN** a player reads `canPlayCard(card)` with no pending penalty
- **THEN** the function returns `true` only if the top discard has no color, the card has no color, or the card matches the top discard's color or symbol
- **AND** returns `false` otherwise

#### Scenario: Local response check

- **WHEN** a penalty is pending
- **THEN** the only playable cards are equal-or-higher replies to the latest draw card

#### Scenario: Turn awareness

- **WHEN** a player reads `isMyTurn` from the hook
- **THEN** it returns `true` only when `currentTurn === myClientId` and the game is not frozen

### Requirement: Host action observation

The system SHALL have the host observe the `actionsMap` for new player actions.

#### Scenario: Host detects new action

- **WHEN** a player writes an action to `actionsMap`
- **THEN** the host's observer fires
- **AND** the host reads the action for the player whose entry changed

#### Scenario: Host ignores null entries

- **WHEN** the host observes an `actionsMap` change with a `null` value
- **THEN** the host does not process it (null means cleared/consumed)

### Requirement: Host action validation

The system SHALL validate all player actions before execution.

#### Scenario: Turn validation

- **WHEN** the host receives an action from a player
- **THEN** the host checks that it is currently that player's turn
- **AND** rejects the action if it is not their turn

#### Scenario: Card ownership validation

- **WHEN** the host receives a `PLAY_CARD` action
- **THEN** the host checks that the player's hand (in `dealtHandsMap`) contains the referenced `cardId`
- **AND** rejects the action if the card is not in their hand

#### Scenario: Card playability validation

- **WHEN** the host receives a `PLAY_CARD` action
- **THEN** the host checks that the card is playable against the current discard top card
- **AND** rejects the action if the card cannot be played

#### Scenario: Wild card color validation

- **WHEN** the host receives a `PLAY_CARD` action for a wild card
- **THEN** the host checks that `chosenColor` is present and is a valid `CardColor`
- **AND** rejects the action if `chosenColor` is missing or invalid

#### Scenario: Invalid action handling

- **WHEN** the host determines an action is invalid
- **THEN** the host clears the action from `actionsMap` (sets to `null`)
- **AND** no game state changes occur
- **AND** no explicit rejection message is sent to the player

### Requirement: Host action execution

The system SHALL execute valid actions atomically in a Yjs transaction.

#### Scenario: Atomic state update

- **WHEN** the host executes a valid action
- **THEN** all resulting state changes are wrapped in a single `doc.transact()` call
- **AND** peers see all changes atomically (no partial updates)

#### Scenario: Play card execution

- **WHEN** the host executes a valid `PLAY_CARD` action
- **THEN** the card is removed from the player's hand in `dealtHandsMap`
- **AND** the card is added to the discard pile in `gameStateMap`
- **AND** the player's card count is updated in `playerCardCounts`
- **AND** card effects are applied, including any change in pending penalty
- **AND** the turn is advanced (unless win detected)
- **AND** the action is cleared from `actionsMap`

#### Scenario: Draw card execution

- **WHEN** the host executes a valid `DRAW_CARD` action with no pending penalty
- **THEN** one card is removed from the host's in-memory deck when available
- **AND** the card is added to the player's hand in `dealtHandsMap`
- **AND** the player's card count is incremented in `playerCardCounts`
- **AND** the action is cleared from `actionsMap`

#### Scenario: Penalty draw execution

- **WHEN** the host accepts `DRAW_CARD` during a pending penalty
- **THEN** it resolves the shared total once and clears the action
- **AND** it does not also deal an ordinary draw

### Requirement: Force Play draw validation

The system SHALL reject `DRAW_CARD` actions when the Force Play house rule is enabled and the player has a playable card.

#### Scenario: Draw rejected when playable card exists

- **WHEN** the host receives a `DRAW_CARD` action
- **AND** the Force Play setting is enabled
- **AND** the player's hand contains at least one playable card
- **THEN** the host SHALL reject the action (clear from `actionsMap`)
- **AND** no game state changes occur

#### Scenario: Draw allowed when no playable card exists

- **WHEN** the host receives a `DRAW_CARD` action
- **AND** the Force Play setting is enabled
- **AND** the player's hand contains no playable cards
- **THEN** the host SHALL execute the draw normally

#### Scenario: Draw unaffected when Force Play is disabled

- **WHEN** the host receives a `DRAW_CARD` action
- **AND** the Force Play setting is disabled (default)
- **THEN** the host SHALL execute the draw normally regardless of hand contents

### Requirement: Client-side draw availability

The `useGamePlay` hook SHALL expose a `canDraw` boolean reflecting whether the current player is allowed to draw.

#### Scenario: canDraw when Force Play disabled

- **WHEN** the Force Play setting is disabled
- **THEN** `canDraw` SHALL be `true`

#### Scenario: canDraw when Force Play enabled and no playable card

- **WHEN** the Force Play setting is enabled
- **AND** the player's hand has no playable cards
- **THEN** `canDraw` SHALL be `true`

#### Scenario: canDraw when Force Play enabled and playable card exists

- **WHEN** the Force Play setting is enabled
- **AND** the player's hand has at least one playable card
- **THEN** `canDraw` SHALL be `false`

### Requirement: Consistent penalty validation

During a pending penalty the local controls and host SHALL use the same legal replies for playability and Force Play. The host MUST reject invalid actions and clear them without changing the penalty, hands, discard, outcomes or turn.

#### Scenario: Deliberate acceptance

- **WHEN** Force Play is off and the current player holds a legal stacking card
- **THEN** both stacking and accepting the full penalty are permitted
- **AND** acceptance produces the same public result as acceptance without a legal reply

#### Scenario: Forced stack

- **WHEN** Force Play is on and a legal stacking card is held
- **THEN** the local deck action is disabled and the host rejects a submitted draw
- **AND** the player chooses which legal card to play

#### Scenario: Ordinary match cannot prevent an automatic penalty

- **WHEN** both rules are on and a player facing +4 holds a matching-color +2 and a regular Wild but no +4
- **THEN** neither card qualifies as a legal reply and the host automatically deals the total
- **AND** no `DRAW_CARD` action is required or generated

#### Scenario: Invalid remote response

- **WHEN** a player submits an out-of-turn action, an unowned card, an illegal reply or a +4 without a valid color
- **THEN** the host rejects the action and the same player remains responsible for the pending total

### Requirement: Host validation of Seven Swap

The host SHALL require a valid target only for a legal non-final seven with Seven Swap enabled. It MUST verify the turn, active game, ownership, playability and current target eligibility before executing the play.

#### Scenario: Missing or invalid choice

- **WHEN** a mandatory swap arrives with a missing or malformed target, the initiating player's ID, or an ID outside the active turn order
- **THEN** the host clears the action without changing hands, counts, discard, turn, penalty, scores or outcomes

#### Scenario: Opponent becomes unavailable

- **WHEN** the target has disconnected, been replaced, lost their dealt hand or has an empty hand by the time the host processes the action
- **THEN** the host clears the action without executing the play or redirecting the exchange to another player

#### Scenario: A target cannot override ordinary rules

- **WHEN** a player submits an out-of-turn, unowned or illegal seven, including a seven matching the color of a pending draw penalty
- **THEN** the host rejects it even with a valid target and leaves the game unchanged

#### Scenario: Target supplied outside a mandatory swap

- **WHEN** a valid play includes a target but Seven Swap is off or absent, the card is not a seven, or the seven is the last card
- **THEN** the host ignores the target, applies the applicable play and win rules and produces no Seven Swap exchange
- **AND** an enabled non-final zero still rotates all hands in the direction of play regardless of the supplied target

### Requirement: Host validation of Zero Swap

The host SHALL accept an enabled non-final zero through ordinary card play without requiring a target. It MUST validate the entire rotation before changing any hand or the discard.

#### Scenario: Illegal zero

- **WHEN** a player submits an out-of-turn, unowned or unplayable zero, including a matching-color zero during a pending draw penalty
- **THEN** the host clears the action without changing hands, counts, discard, turn, penalty, scores or outcomes

#### Scenario: Incomplete rotation

- **WHEN** an enabled non-final zero would involve a duplicated, disconnected or orphaned seat or a missing or empty hand
- **THEN** the host clears the action without executing the play or skipping any seat to complete a smaller rotation

#### Scenario: Play after a roster change

- **WHEN** play resumes after a replacement or removal and a valid non-final zero is played with Zero Swap enabled
- **THEN** the rotation uses exactly the current participants in their updated seat order
- **AND** players outside that order neither give nor receive a hand
