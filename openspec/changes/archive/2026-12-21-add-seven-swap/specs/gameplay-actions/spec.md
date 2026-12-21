# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

- **WHEN** a valid play includes a target but the rule is off or absent, the card is not a seven, or the seven is the last card
- **THEN** the host ignores the target, applies the existing play and win rules and produces no exchange
