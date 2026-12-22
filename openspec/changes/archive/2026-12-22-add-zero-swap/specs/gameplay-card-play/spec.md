# Spec Delta

## ADDED Requirements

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
