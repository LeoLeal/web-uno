# Spec: Gameplay Card Play

## Purpose

Defines core card play mechanics in Uno - validation rules, action card effects, draw mechanics, and card count tracking.

## Requirements

### Requirement: Card play validation rules

The system SHALL validate that a card can be played against the current game state. The active color is derived from the top discard card's `color` property (not stored separately in game state).

#### Scenario: No active color — any card playable

- **WHEN** the top discard card has no color (e.g. wild first card at game start)
- **THEN** any card is considered playable (any color matches)

#### Scenario: Wild card always playable

- **WHEN** a player attempts to play a card with no color (wild or wild-draw4)
- **THEN** the card is considered playable regardless of the top discard card

#### Scenario: Color match

- **WHEN** a player attempts to play a card whose color matches the top discard card's color
- **THEN** the card is considered playable

#### Scenario: Symbol match

- **WHEN** a player attempts to play a card whose symbol matches the top discard card's symbol
- **THEN** the card is considered playable (even if colors differ)

#### Scenario: No match

- **WHEN** a player attempts to play a card that has a color, does not match the top discard card's color, and does not match the top discard's symbol
- **THEN** the card is not playable

### Requirement: Active color derivation

The `useGamePlay` hook SHALL expose a derived `activeColor` getter that reads the top discard card's `color` property, returning `null` when the top card has no color.

#### Scenario: Active color follows the top discard

- **WHEN** a blue card becomes the top discard
- **THEN** `activeColor` is `blue` regardless of the previous discard's color

#### Scenario: Top discard has no color

- **WHEN** the top discard is a Wild card with no chosen color
- **THEN** `activeColor` is `null`

### Requirement: Skip card effect

The system SHALL apply the Skip effect when a Skip card is played.

#### Scenario: Skip card played

- **WHEN** a player plays a Skip card
- **THEN** the next player in the current direction is skipped

### Requirement: Reverse card effect

The system SHALL reverse the play direction when a Reverse card is played.

#### Scenario: Reverse card played

- **WHEN** a player plays a Reverse card
- **THEN** the `direction` value in game state is flipped (`1` becomes `-1`, `-1` becomes `1`)

### Requirement: Draw Two card effect

The system SHALL force the next player to draw 2 cards when a Draw Two is played.

#### Scenario: Draw Two card played

- **WHEN** a player plays a Draw Two card
- **THEN** the host deals 2 cards from the deck to the next player
- **AND** those cards are added to the next player's hand in `dealtHandsMap`
- **AND** the next player's card count is incremented by 2
- **AND** the next player's turn is skipped

### Requirement: Draw card action

The system SHALL allow the current player to draw one card from the deck.

#### Scenario: Player draws a card

- **WHEN** the current player submits a `DRAW_CARD` action
- **THEN** the host removes one card from the top of the in-memory deck
- **AND** the card is added to the player's hand in `dealtHandsMap`
- **AND** the player's card count is incremented by 1
- **AND** the turn advances to the next player

#### Scenario: Draw when deck is empty

- **WHEN** the current player draws and the deck is empty
- **THEN** the host takes all cards from the discard pile except the top card
- **AND** shuffles them to form a new deck
- **AND** the draw proceeds from the new deck

#### Scenario: Draw when deck and discard are exhausted

- **WHEN** the deck is empty and the discard pile has only the top card
- **THEN** the draw action fails silently (player cannot draw)
- **AND** the turn still advances to the next player

### Requirement: Player card count tracking

The system SHALL maintain accurate card counts for all players in the shared game state.

#### Scenario: Card count decremented on play

- **WHEN** a player plays a card
- **THEN** their entry in `playerCardCounts` is decremented by 1

#### Scenario: Card count incremented on draw

- **WHEN** a player draws a card (or is forced to draw)
- **THEN** their entry in `playerCardCounts` is incremented by the number of cards drawn

### Requirement: Shared card playability function

The system SHALL provide a pure function `isCardPlayable(card, topDiscard)` in `lib/game/cards.ts` for determining if a card can be played against the current top discard card.

#### Scenario: Function used by host validation

- **WHEN** the host validates a `PLAY_CARD` action
- **THEN** it SHALL use `isCardPlayable` for the playability check

#### Scenario: Function used by client pre-validation

- **WHEN** the `useGamePlay` hook checks card playability
- **THEN** it SHALL use `isCardPlayable` for the playability check

### Requirement: Hand playability check function

The system SHALL provide a pure function `hasPlayableCard(hand, topDiscard)` that returns `true` if any card in the hand is playable.

#### Scenario: No playable cards

- **WHEN** `hasPlayableCard` is called with a hand containing no playable cards
- **THEN** it SHALL return `false`

#### Scenario: At least one playable card

- **WHEN** `hasPlayableCard` is called with a hand containing at least one playable card
- **THEN** it SHALL return `true`
