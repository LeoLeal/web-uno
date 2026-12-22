# Spec: Gameplay Card Play

## Purpose

Defines core card play mechanics in Uno - validation rules, action card effects, draw mechanics, and card count tracking.

## Requirements

### Requirement: Card play validation rules

The system SHALL validate that a card can be played against the current game state. The active color is derived from the top discard card's `color` property (not stored separately in game state). Ordinary matching applies unless a stacking penalty is pending, in which case only equal-or-higher draw cards are legal.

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

### Requirement: Player card count tracking

The system SHALL maintain accurate card counts for all players in the shared game state.

#### Scenario: Card count decremented on play

- **WHEN** a player plays a card without exchanging hands
- **THEN** their entry in `playerCardCounts` is decremented by 1

#### Scenario: Card count incremented on draw

- **WHEN** a player draws a card (or is forced to draw)
- **THEN** their entry in `playerCardCounts` is incremented by the number of cards drawn

#### Scenario: Counts after Seven Swap

- **WHEN** a player with four cards plays a seven and swaps with a player holding two cards
- **THEN** the player who played the seven has two cards, the target has three and every other count is unchanged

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

### Requirement: Mandatory Seven Swap effect

With Seven Swap enabled, a player who legally plays a seven and retains cards SHALL exchange their entire remaining hand with their chosen opponent after discarding the seven. The turn MUST advance one seat from the player who played the seven in the current direction.

#### Scenario: Two identical sevens

- **WHEN** Alice holds two distinct red sevens and a blue five and plays one red seven to swap with Bob
- **THEN** the selected seven is on top of the discard pile, red remains active and Bob receives the other red seven and the blue five
- **AND** Alice receives exactly Bob's former hand and every other hand and the deck remain unchanged

#### Scenario: Target is outside the next seat

- **WHEN** the current direction makes Bob next after Alice and Alice exchanges hands with Charlie
- **THEN** Bob takes the next turn and the direction, seats and scores are unchanged

#### Scenario: Force Play remains in effect

- **WHEN** Force Play is enabled and a non-final seven is the only playable card
- **THEN** drawing remains unavailable even after canceling selection and playing the seven still requires a target

### Requirement: Opening and final sevens

Seven Swap SHALL leave opening number-card behavior and victory by empty hand unchanged.

#### Scenario: Opening seven

- **WHEN** a seven is flipped to start a game or subsequent round
- **THEN** the designated starter plays normally with no picker, exchange or swap outcome

#### Scenario: Winning seven

- **WHEN** a player legally discards their last card, a seven, with Seven Swap enabled
- **THEN** that player immediately wins the round or game without choosing a target, exchanging hands or generating a swap outcome
- **AND** the seven remains on top, the winner retains the final turn and the other hands remain intact for normal scoring in single-round, finite and endless modes

### Requirement: Automatic Zero Swap rotation

With Zero Swap enabled, a legal non-final zero SHALL pass each player's entire hand after the discard to the next seat in the current direction. Play MUST advance one seat from the player who discarded the zero, with no change to seats, direction, deck or scores.

#### Scenario: Clockwise rotation

- **WHEN** Alice, Bob and Carol sit in that order with four, two and one cards respectively and Alice plays a red zero clockwise
- **THEN** Bob receives Alice's remaining three cards, Carol receives Bob's two and Alice receives Carol's one
- **AND** Bob takes the next turn with the red zero on top and red active

#### Scenario: Counterclockwise rotation

- **WHEN** the same players are seated in that order and Alice plays a non-final zero counterclockwise
- **THEN** Carol receives Alice's remaining hand, Bob receives Carol's and Alice receives Bob's
- **AND** Carol plays next

#### Scenario: Two players

- **WHEN** either player plays a non-final zero in a two-player game
- **THEN** the two remaining hands exchange once in either direction and the opponent plays next

#### Scenario: Other house rules

- **WHEN** a non-final zero is the only playable card with Force Play and Seven Swap also enabled
- **THEN** drawing remains unavailable and playing the zero rotates hands immediately without an opponent picker
- **AND** a subsequent non-final seven still requires the usual opponent selection

### Requirement: Opening and final zeros

Zero Swap SHALL preserve the normal opening deal and victory by empty hand.

#### Scenario: Opening zero

- **WHEN** a zero opens a game or subsequent round
- **THEN** everyone retains their dealt hand and the designated starter plays normally without a rotation outcome

#### Scenario: Winning zero

- **WHEN** a player legally discards their last card, a zero
- **THEN** that player wins immediately and retains the final turn with the zero on top
- **AND** no rotation occurs, no rotation outcome is generated and opponents retain their hands for normal scoring in single-round, finite and endless modes
