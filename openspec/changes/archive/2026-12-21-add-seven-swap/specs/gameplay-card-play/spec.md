# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
