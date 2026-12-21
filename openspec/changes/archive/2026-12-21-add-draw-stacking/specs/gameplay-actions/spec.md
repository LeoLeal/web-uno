# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
