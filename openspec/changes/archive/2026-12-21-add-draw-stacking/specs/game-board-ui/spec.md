# Spec Delta

## MODIFIED Requirements

### Requirement: Deck pile click to draw

The system SHALL allow the current player to click the deck pile for a permitted draw, including acceptance of a pending penalty.

#### Scenario: Clicking deck on your turn

- **WHEN** it is the player's turn, drawing is permitted and they click the deck pile
- **THEN** a `DRAW_CARD` action is submitted
- **AND** one click accepts the entire pending total or draws a single card in ordinary play

#### Scenario: Clicking deck when not your turn

- **WHEN** it is not the player's turn and they click the deck pile
- **THEN** no action is submitted

#### Scenario: Deck pile cursor

- **WHEN** it is the player's turn and drawing is allowed
- **THEN** the deck pile shows a pointer cursor
- **WHEN** it is not the player's turn or drawing is blocked
- **THEN** the deck pile shows a default cursor and cannot submit a draw

## ADDED Requirements

### Requirement: In-game settings icons

Once play starts, the board SHALL show settings at the bottom-left of the play area, below both piles and above the player's hand. The first row MUST show starting hand size and score mode as read-only icons with values. The second row MUST show tappable icons for enabled house rules and the manual-draw warning when applicable. It MUST be omitted when no rules are enabled. The group SHALL be visible regardless of whose turn it is.

#### Scenario: Standard game

- **WHEN** a game starts with default settings
- **THEN** a single row shows a starting-hand icon with 7 and a score-mode icon indicating Single Round side by side
- **AND** no space is reserved for a second row
- **AND** no house-rule icons, disabled placeholders or "Coming soon" labels appear
- **AND** the group was absent in the lobby

#### Scenario: Custom settings

- **WHEN** a game starts with ten cards, a 200-point target, Draw Stacking and Force Play
- **THEN** all players see 10 cards and the 200-point target side by side in the first row
- **AND** the second row shows the Draw Stacking and Force Play buttons side by side
- **AND** the icons remain visible between turns, including when no stack is pending
- **AND** an endless game uses the infinity symbol with an accessible label for endless play

#### Scenario: Only enabled rules appear

- **WHEN** a player joins or resumes a game with Force Play enabled and Draw Stacking disabled
- **THEN** the group includes Force Play and omits Draw Stacking
- **AND** the same inclusion rule applies independently to every house rule

#### Scenario: Placement between piles and hand

- **WHEN** the board is shown on a narrow phone or a desktop
- **THEN** each visible row aligns with the left edge of the play area
- **AND** enabled house rules stay in their own row directly below the basic settings
- **AND** the entire group sits below the draw and discard piles and their labels, and above the player's hand
- **AND** every icon remains accessible without overlapping the hand, player number, turn cues or chat

### Requirement: Manual-draw warning

The board SHALL show a separate tappable warning icon beside Draw Stacking in the second row if and only if Draw Stacking is enabled and Force Play is disabled. The warning MUST follow the same accessibility, activation and dismissal behavior as rule tooltips.

#### Scenario: Manual penalty draws

- **WHEN** Draw Stacking is on and Force Play is off
- **THEN** all players see the warning throughout play, independent of their hand, turn, pending total or other house rules
- **AND** activating the warning shows “Automatic penalty draws are disabled. Tap the draw pile to take the full penalty, even if you can't stack.”
- **AND** activating the Draw Stacking icon shows the equal-or-higher rule description separately

#### Scenario: Both rules enabled

- **WHEN** Draw Stacking and Force Play are both on
- **THEN** both rule buttons remain visible and the warning is absent, even while a mandatory reply is pending

#### Scenario: Stacking disabled

- **WHEN** Draw Stacking is off or absent
- **THEN** neither the Draw Stacking button nor the warning appears, regardless of Force Play

### Requirement: In-game house rule tooltips

Each enabled house-rule icon SHALL be an accessible button that opens a tooltip containing the rule name and the same description available in the lobby. Players MUST be able to read the tooltip locally without changing settings, submitting an action, or interrupting play.

#### Scenario: Read a rule

- **WHEN** a player clicks, taps or uses the keyboard to activate an enabled rule's icon, including outside their turn
- **THEN** its tooltip opens within the viewport and is associated with the named button for screen readers
- **AND** activating another rule replaces the previous tooltip
- **AND** no other player sees the interaction

#### Scenario: Dismiss help

- **WHEN** the player activates the same icon again, presses Escape or taps outside the tooltip and trigger
- **THEN** the tooltip closes and the game remains interactive

### Requirement: Public total and private response choices

The board SHALL show the pending total on the draw pile to all players. Only the current player SHALL see which responses are legal in their hand and whether they can take the penalty.

#### Scenario: Visible and accessible total

- **WHEN** a stack grows from two to six
- **THEN** the deck indicator changes from `+2` to `+6` on desktop and mobile
- **AND** screen readers can identify the pending amount
- **AND** the indicator disappears when the penalty clears

#### Scenario: Identical public information

- **WHEN** Draw Stacking is on, Force Play is off and two otherwise identical turns differ only in whether the responder holds a legal stacking card
- **THEN** opponents see the same turn indication, total and waiting behavior
- **AND** no opponent-facing hint, sound or automatic reaction reveals eligibility

#### Scenario: Private legal responses

- **WHEN** the local player faces a pending penalty
- **THEN** only valid replies are highlighted and playable, and other cards are dimmed and inactive
- **AND** choosing a Wild +4 opens the normal color picker
- **AND** with Force Play off, a player without a valid reply still has to activate the deck
- **AND** with Force Play on, the deck is disabled while a legal reply is required

#### Scenario: No forced response available

- **WHEN** both rules are enabled and the recipient lacks a legal reply
- **THEN** the board shows the resolved penalty without briefly prompting the recipient to act or displaying an intermediate pending total

### Requirement: Feedback for a settled stack

The board SHALL defer penalty feedback until the penalty resolves. During active play, a settled stack MUST produce a single set of feedback for the actual cards dealt.

#### Scenario: Pending stack

- **WHEN** an opening or played card starts or extends a pending stack
- **THEN** no draw trail, draw sound, automatic penalty reaction or `SKIPPED` cue fires for that pending amount
- **AND** normal discard and turn cues still apply

#### Scenario: Live settlement

- **WHEN** a penalty is drawn manually or dealt automatically and play continues
- **THEN** the recipient sees `SKIPPED` once and the board animates one face-down card per card dealt, including counts above four
- **AND** reduced motion shows the actual positive count instead
- **AND** existing mute, reaction and recovery rules apply once to that outcome
- **AND** subsequent play remains available throughout the feedback
