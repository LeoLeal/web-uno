# Spec Delta

## MODIFIED Requirements

### Requirement: Card play validation rules

The system SHALL validate a play against the current game state. The top discard's color determines the active color. Ordinary matching applies unless a stacking penalty is pending, in which case only equal-or-higher draw cards are legal.

#### Scenario: No active color — any card playable

- **WHEN** the top discard card has no color (e.g. wild first card at game start)
- **THEN** any card is considered playable (any color matches)

#### Scenario: Wild card always playable

- **WHEN** no penalty is pending and a player attempts to play a card with no color (wild or wild-draw4)
- **THEN** the card is considered playable regardless of the top discard card

#### Scenario: Color match

- **WHEN** no penalty is pending and a card's color matches the top discard card's color
- **THEN** the card is considered playable

#### Scenario: Symbol match

- **WHEN** no penalty is pending and a card's symbol matches the top discard card's symbol
- **THEN** the card is considered playable (even if colors differ)

#### Scenario: No match

- **WHEN** a player attempts to play a colored card matching neither the color nor symbol of the top discard
- **THEN** the card is not playable

#### Scenario: Reply to a Draw Two

- **WHEN** a penalty is pending and the last draw card is +2
- **THEN** only another +2 of any color or a Wild +4 is playable
- **AND** this remains true after two +2 cards have accumulated a total of four

#### Scenario: Reply to a Wild Draw Four

- **WHEN** a penalty is pending and the last draw card is +4
- **THEN** only a Wild +4 is playable, even if a +2 matches the chosen color
- **AND** a regular Wild, Skip, Reverse or number card cannot respond to either draw card

### Requirement: Draw Two card effect

The system SHALL apply a penalty of two when a Draw Two is played. With Draw Stacking enabled, the penalty adds to the total until manual acceptance, an unavoidable Force Play penalty or a winning play.

#### Scenario: Draw Two card played

- **WHEN** a player plays a Draw Two card with stacking disabled during ongoing play
- **THEN** the host deals 2 cards from the deck to the next player
- **AND** those cards are added to the next player's hand in `dealtHandsMap`
- **AND** the next player's card count is incremented by 2
- **AND** the next player's turn is skipped

#### Scenario: Start or extend a stack

- **WHEN** a player makes a legal nonfinal +2 play with stacking enabled
- **THEN** the total increases by two from zero or the prior total
- **AND** the total remains pending unless Force Play is on and the recipient has neither a +2 nor a +4, in which case they draw the total automatically

### Requirement: Draw card action

The system SHALL allow an eligible current player to draw one card in normal play or accept the entire pending penalty in one action.

#### Scenario: Player draws a card

- **WHEN** the current player submits a permitted `DRAW_CARD` action with no penalty pending
- **THEN** the host removes one card from the top of the in-memory deck
- **AND** the card is added to the player's hand in `dealtHandsMap`
- **AND** the player's card count is incremented by 1
- **AND** the turn advances to the next player

#### Scenario: Draw when deck is empty

- **WHEN** the deck runs out during any draw
- **THEN** the host takes all cards from the discard pile except the top card
- **AND** shuffles them to form a new deck
- **AND** the draw proceeds from the new deck

#### Scenario: Draw when deck and discard are exhausted

- **WHEN** an ordinary draw is requested with an empty deck and only the top discard
- **THEN** the draw action fails silently (player cannot draw)
- **AND** the turn still advances to the next player

#### Scenario: Accept accumulated penalty

- **WHEN** a player accepts a pending total of eight after +2, +2 and +4
- **THEN** the host deals eight cards or as many as remain available after reshuffling
- **AND** the recipient's hand and count increase by the actual number dealt
- **AND** the entire penalty clears even if zero cards are available
- **AND** ordinary matching resumes against the unchanged top discard
