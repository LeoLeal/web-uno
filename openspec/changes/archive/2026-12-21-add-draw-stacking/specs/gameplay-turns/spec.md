# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
