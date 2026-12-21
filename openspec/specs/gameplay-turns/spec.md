# Spec: Gameplay Turns

## Purpose

Defines turn progression mechanics in Uno - how turns advance, direction changes, and how action cards affect turn order.

## Requirements

### Requirement: Turn advancement
The system SHALL advance the turn to the next player after each action is executed.

#### Scenario: Normal turn advancement
- **WHEN** a player plays a number card or draws a card
- **THEN** the turn advances to the next player in `turnOrder` following the current `direction`

#### Scenario: Clockwise direction
- **WHEN** direction is `1` (clockwise)
- **THEN** the next player is the next index in `turnOrder` (wrapping to 0 after the last index)

#### Scenario: Counter-clockwise direction
- **WHEN** direction is `-1` (counter-clockwise)
- **THEN** the next player is the previous index in `turnOrder` (wrapping to the last index from 0)

### Requirement: Skip card effect on turns
The system SHALL skip the next player's turn when a Skip card is played.

#### Scenario: Skip advances past next player
- **WHEN** a player plays a Skip card
- **THEN** the turn advances past the next player in the current direction
- **AND** the skipped player does not get to act

### Requirement: Reverse card effect on turns
The system SHALL reverse the play direction when a Reverse card is played.

#### Scenario: Reverse changes direction
- **WHEN** a player plays a Reverse card
- **THEN** the direction changes from `1` to `-1` or from `-1` to `1`
- **AND** the turn advances one position in the new direction

### Requirement: Draw Two effect on turns
The system SHALL skip the next player's turn on a nonfinal Draw Two when stacking is disabled or Force Play makes the penalty unavoidable.

#### Scenario: Draw Two skips next player
- **WHEN** a player plays a nonfinal Draw Two card with stacking disabled
- **THEN** the next player in the current direction is dealt 2 cards from the deck
- **AND** the next player's turn is skipped
- **AND** the turn advances to the player after the skipped player

#### Scenario: Draw Two passes a penalty
- **WHEN** a player plays a nonfinal Draw Two with stacking enabled
- **THEN** the next player in the current direction faces the updated total under the stacking response rules

### Requirement: Wild Draw Four effect on turns
The system SHALL skip the next player's turn on a nonfinal Wild Draw Four when stacking is disabled or Force Play makes the penalty unavoidable.

#### Scenario: Wild Draw Four skips next player
- **WHEN** a player plays a nonfinal Wild Draw Four card with stacking disabled
- **THEN** the next player in the current direction is dealt 4 cards from the deck
- **AND** the next player's turn is skipped
- **AND** the turn advances to the player after the skipped player

#### Scenario: Wild Draw Four passes a penalty
- **WHEN** a player plays a nonfinal Wild Draw Four with stacking enabled
- **THEN** the next player in the current direction faces the updated total under the stacking response rules

### Requirement: Turn state in game state
The system SHALL track the current turn and direction in the shared game state.

#### Scenario: Current turn identifies active player
- **WHEN** the game is in PLAYING status
- **THEN** `currentTurn` in `gameStateMap` contains the `clientId` of the player who must act

#### Scenario: Direction tracks play order
- **WHEN** the game is in PLAYING status
- **THEN** `direction` in `gameStateMap` is `1` (clockwise) or `-1` (counter-clockwise)

### Requirement: Turn frozen during pause
The system SHALL not advance turns when the game is paused.

#### Scenario: No turn changes while paused
- **WHEN** the game status is `PAUSED_WAITING_PLAYER`
- **THEN** no actions are processed
- **AND** `currentTurn` does not change

### Requirement: Stacking response rules
With Draw Stacking enabled, the game SHALL wait for a response to each nonfinal penalty unless Force Play is enabled and no legal reply exists. In that case it MUST immediately deal the accumulated penalty and skip the recipient. The game MUST NOT automatically play a card or impose a response timeout.

#### Scenario: Optional response
- **WHEN** Force Play is disabled
- **THEN** the recipient must explicitly play a legal reply or take the penalty
- **AND** the game waits for a manual draw even if no legal reply exists

#### Scenario: Mandatory response
- **WHEN** Force Play is enabled and the recipient has a legal reply
- **THEN** play waits for that player to choose a legal draw card and any required color
- **AND** the recipient cannot take the penalty instead

#### Scenario: Automatic penalty
- **WHEN** Force Play is enabled and the recipient has no legal reply
- **THEN** the recipient automatically draws the accumulated penalty without a response turn
- **AND** play advances exactly one seat past the recipient in the current direction

#### Scenario: Stack and pass
- **WHEN** the current player adds a legal draw card and retains cards
- **THEN** the updated penalty passes exactly one seat in the current direction, wrapping around as necessary
- **AND** in a two-player game the previous player faces the same response rules, including automatic settlement

#### Scenario: Acceptance consumes the turn
- **WHEN** a player takes the penalty
- **THEN** they cannot play again as part of that turn
- **AND** play advances one seat from the recipient without skipping anyone else
