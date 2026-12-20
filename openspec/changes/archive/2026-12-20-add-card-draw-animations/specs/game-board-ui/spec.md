# Spec Delta

## ADDED Requirements

### Requirement: Face-down draw animation
For each live draw, the board SHALL animate one face-down card per card actually drawn from the visible deck to the recipient. The animation MUST preserve card privacy and allow play to continue without waiting for completion or acknowledgment.

#### Scenario: Local draw
- **WHEN** the local player draws a card voluntarily or through a penalty
- **THEN** the card travels back-side up from the deck to the local hand
- **AND** the new face becomes visible to the recipient as the card joins their hand

#### Scenario: Opponent draw
- **WHEN** another player draws a card
- **THEN** the card travels from the deck to that player's avatar on both mobile and desktop
- **AND** the card back disappears at the avatar without showing the face

#### Scenario: Multiple cards form a trail
- **WHEN** a player receives two or four cards from a single penalty
- **THEN** the board launches two or four separate card backs respectively along the same path
- **AND** successive launches overlap closely enough for all cards to be in flight together

#### Scenario: Partial draw or empty deck
- **WHEN** the deck supplies fewer cards than requested
- **THEN** exactly the supplied number of cards fly, including zero when none are available

#### Scenario: Opening penalty
- **WHEN** a live game or round starts with a Draw Two
- **THEN** the board animates only the extra cards drawn by the starting player

#### Scenario: Play continues during the trail
- **WHEN** another action resolves during a draw animation
- **THEN** the board accepts the new game state immediately and presents any new draw once
- **AND** the animation never blocks access to playable cards or the deck

#### Scenario: Reduced motion
- **WHEN** a player prefers reduced motion
- **THEN** the board gives a stationary cue at the destination with the actual positive draw count and updates the hand immediately

### Requirement: Local skipped turn indicator
The board SHALL temporarily display `SKIPPED` in the usual `Your Turn!` position above the affected player's hand when a Draw Two, Wild Draw Four or Skip costs that player a turn.

#### Scenario: Draw penalty or Skip takes effect
- **WHEN** a player loses a turn to Draw Two, Wild Draw Four or Skip
- **THEN** only that player sees `SKIPPED` once for the entire effect
- **AND** a Skip alone launches no cards

#### Scenario: Turn indicator takes precedence
- **WHEN** the skipped player becomes active before `SKIPPED` fades
- **THEN** `Your Turn!` immediately replaces `SKIPPED`

#### Scenario: Unrelated turn changes
- **WHEN** a player draws voluntarily or Reverse is applied
- **THEN** the board shows no `SKIPPED` label for that action

#### Scenario: Restored game state
- **WHEN** a player reconnects, resumes a paused game or loads an existing hand
- **THEN** the board does not replay earlier draw animations or skipped turn indicators
