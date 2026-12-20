# Spec Delta

## ADDED Requirements

### Requirement: Play direction indicator

The board SHALL continuously display the shared direction of play during gameplay, with a left arrow, the uppercase label “PLAY DIRECTION”, and a right arrow in that order.

#### Scenario: Placement and appearance

- **WHEN** the board displays the opponents and card piles
- **THEN** the indicator is centered horizontally below all opponent rows and above the draw and discard piles
- **AND** the medium-weight cream label sits between two mirrored gold SVG arrows with thick shafts and prominent arrowheads
- **AND** each arrow is 32px wide below a viewport width of 768px and 40px wide at or above 768px
- **AND** the indicator stays on one line without obscuring opponents or piles

#### Scenario: Short screen with multiple opponents

- **WHEN** a short viewport displays a game with opponent scores
- **THEN** the board uses a compact opponent layout while preserving player order, names, position badges, scores, and card fans
- **AND** the piles remain clear of the direction indicator, the fixed hand, the turn label, and desktop chat
- **AND** if the opponent rows exceed the available space, players can scroll through them while the indicator and piles stay in place

#### Scenario: Clockwise play

- **WHEN** play proceeds clockwise
- **THEN** the right arrow has 100% opacity and the left arrow has 33% opacity

#### Scenario: Counterclockwise play

- **WHEN** play proceeds counterclockwise
- **THEN** the left arrow has 100% opacity and the right arrow has 33% opacity

#### Scenario: Direction changes during play

- **WHEN** a Reverse changes the shared direction
- **THEN** both arrows transition to their new opacity over 200ms without changing positions
- **AND** ordinary turn advances and skips leave the direction indicator unchanged

#### Scenario: Opening or restoring a round

- **WHEN** a player starts a round or reconnects to an existing round
- **THEN** the indicator reflects the synchronized direction as soon as the board shows that round, including a counterclockwise start caused by an opening Reverse

#### Scenario: Accessible direction

- **WHEN** the indicator appears or the direction changes
- **THEN** screen readers can read “PLAY DIRECTION: clockwise” or “PLAY DIRECTION: counterclockwise” as appropriate
- **AND** the arrows are decorative and have no separate announcements or controls
