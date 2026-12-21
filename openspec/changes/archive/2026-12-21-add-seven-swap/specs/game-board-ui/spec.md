# Spec Delta

## MODIFIED Requirements

### Requirement: Card click interaction

The system SHALL allow the current player to click cards in their hand to play them.

#### Scenario: Clicking a playable card

- **WHEN** it is the player's turn and they click a card that is playable
- **THEN** a wild opens the color picker and an enabled non-final seven opens the opponent picker
- **AND** all other playable cards, including a final seven, submit immediately

#### Scenario: Clicking an unplayable card

- **WHEN** the player clicks a card that is not playable against the current top discard card or pending penalty
- **THEN** no action is submitted
- **AND** the card does not respond to the click

#### Scenario: Clicking a card when not your turn

- **WHEN** the player clicks a card when it is not their turn
- **THEN** no action is submitted and no picker opens

## ADDED Requirements

### Requirement: Seven Swap opponent picker

The active player SHALL choose an eligible opponent in a private modal before submitting a non-final seven with Seven Swap enabled. The modal MUST allow cancellation of the play and MUST provide no way to play the seven while keeping the hand.

#### Scenario: Choose a player

- **WHEN** the opponent picker opens
- **THEN** the board remains visible behind it and the hand, discard and turn remain unchanged
- **AND** each connected opponent in the current turn order appears once with avatar, player number, name and public card count
- **AND** the player cannot select themselves, a disconnected player or a bystander
- **AND** all choices are reachable on mobile and desktop using touch, pointer or keyboard

#### Scenario: Confirm even in a two-player game

- **WHEN** the player selects an opponent, including the sole opponent in a two-player game
- **THEN** the dialog closes and exactly one play is submitted for that seven and opponent

#### Scenario: Cancel or interrupt selection

- **WHEN** the player cancels, presses Escape, clicks the backdrop, or the game pauses or leaves their turn during selection
- **THEN** the picker closes without submitting a play or changing either hand
- **AND** resuming play requires a fresh selection

### Requirement: Display exchanged hands

The board SHALL reflect each swap using the final hands and counts from the host.

#### Scenario: A one-card hand changes owner

- **WHEN** a player with several cards swaps with an opponent holding one card and gives them at least two cards
- **THEN** each participant sees their new hand and opponents see the updated card fans and UNO indicators
- **AND** the seven appears as the initiator's discard without a draw trail, draw sound or skipped-turn indication from the exchange
