# Spec Delta

## MODIFIED Requirements

### Requirement: First discard card effects

The system SHALL apply the appropriate effect when the first card flipped from the deck is an action or wild card. Wild Draw Four is the only card that triggers a reshuffle. The designated starter is first in turn order for game start and rotates for subsequent rounds.

#### Scenario: First card is a number card
- **WHEN** the first card flipped from the deck is a number card (0-9)
- **THEN** no special effect is applied
- **AND** the designated starter takes their turn with direction `1`

#### Scenario: First card is a Skip
- **WHEN** the first card flipped from the deck is a Skip card
- **THEN** the designated starter is skipped
- **AND** the turn starts with the following player in `turnOrder`

#### Scenario: First card is a Reverse
- **WHEN** the first card flipped from the deck is a Reverse card
- **THEN** the direction is set to `-1` (counter-clockwise)
- **AND** the turn starts with the player preceding the designated starter, wrapping to the last player for the first round

#### Scenario: First card is a Draw Two
- **WHEN** the first card flipped from the deck is a Draw Two with stacking disabled
- **THEN** the designated starter is dealt 2 cards from the deck
- **AND** the starter's card count is incremented by 2
- **AND** the starter's turn is skipped
- **AND** the turn starts with the following player in `turnOrder`

#### Scenario: Opening Draw Two with a response turn
- **WHEN** a game or subsequent round opens with a Draw Two and stacking is enabled
- **AND** Force Play is off or the designated starter has a +2 or +4
- **THEN** the designated starter faces a pending total of two with their original hand
- **AND** no player is skipped and no draw outcome is published until settlement

#### Scenario: Unavoidable opening Draw Two
- **WHEN** a game or subsequent round opens with a Draw Two, both rules are enabled and the designated starter has neither a +2 nor a +4
- **THEN** the host deals the opening penalty automatically and starts play with the following player
- **AND** the host publishes one opening outcome with no initiator and leaves no pending total

#### Scenario: First card is a Wild
- **WHEN** the first card flipped from the deck is a Wild card
- **THEN** the card remains on the discard pile with no color assigned
- **AND** the first player may play any card (null active color means any color matches)

#### Scenario: First card is a Wild Draw Four
- **WHEN** the first card flipped from the deck is a Wild Draw Four
- **THEN** the card is returned to the deck
- **AND** the deck is reshuffled
- **AND** a new card is flipped from the deck
- **AND** this process repeats until the first card is not a Wild Draw Four

### Requirement: Host updates game state atomically

The system SHALL wrap all game state changes from a single action in one Yjs transaction.

#### Scenario: Play card transaction
- **WHEN** the host executes a card play
- **THEN** the following are updated in a single `doc.transact()`:
  - Player's hand in `dealtHandsMap`
  - Discard pile in `gameStateMap`
  - `playerCardCounts` in `gameStateMap`
  - `currentTurn` in `gameStateMap` unless the play wins
  - `direction` in `gameStateMap` (if Reverse)
  - Pending total if the play starts, extends or settles a stack
  - Target player's hand in `dealtHandsMap` and card count in `playerCardCounts` if a penalty is dealt
  - Public outcome for any resolved effect
  - `status`, `winner` and applicable scores in `gameStateMap` (if win detected)
  - Player's action in `actionsMap` (cleared to null)

## ADDED Requirements

### Requirement: Shared pending penalty

All players SHALL observe the same pending total, top discard and current respondent. With Force Play off, the pending state MUST be independent of hand eligibility. With both rules on, the host MUST check for an equal-or-higher reply before assigning a response turn.

#### Scenario: Recheck after each draw card
- **WHEN** both rules are enabled and A plays a nonfinal +2, B has a +4 and C has only a +2 as a draw card
- **THEN** the host waits for B to stack
- **AND** when B plays the +4 and retains cards, the host automatically deals the six-card penalty to C in the same update as B's play
- **AND** peers observe no intermediate turn for C, no outstanding penalty and only one draw outcome

#### Scenario: Pause and resume
- **WHEN** a game pauses with a pending penalty
- **THEN** nobody can resolve or extend it during the pause
- **AND** a replacement taking the same hand inherits the pending total
- **AND** if removal changes the recipient, the host applies the stacking response rules to the new recipient on resume
- **AND** reconnecting alone never repeats a resolved draw

#### Scenario: Clean start and end
- **WHEN** a game ends or a new game or round starts
- **THEN** any previous pending total is cleared
- **AND** only an enabled opening +2 can establish an initial penalty

### Requirement: Single outcome for a settled stack

The host SHALL publish exactly one penalty outcome per settlement, including totals above four, together with the actual hand, count, turn and pending-total updates. Unresolved plays MUST produce no draw or skip outcome.

#### Scenario: Mixed stack
- **WHEN** A plays +2, B responds with +4 and C draws the penalty manually or automatically with six cards available
- **THEN** all peers receive one Wild Draw Four penalty outcome with B as initiator, C as recipient and count six
- **AND** the outcome contains no drawn card identities or information about unused replies

#### Scenario: Opening penalty accepted directly
- **WHEN** the starter accepts an opening +2 without stacking
- **THEN** the outcome identifies the starter as recipient and has no initiating player

#### Scenario: Insufficient cards
- **WHEN** fewer cards remain after reshuffling than the pending total
- **THEN** the outcome records only the actual count dealt, including zero
- **AND** no residual penalty carries forward
