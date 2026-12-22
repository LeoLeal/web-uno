# Spec: Game Board UI

## Purpose

Visual layout for the Uno game board showing player's hand, opponents, deck, and discard pile.

## Requirements

### Requirement: Player Hand Display

The system SHALL display the current player's cards fanned in an arc at the bottom of the screen, with a player number label.

#### Scenario: Hand fan appearance

- **WHEN** the game is playing and the player has cards
- **THEN** cards are displayed in a curved arc resembling cards held in a hand
- **AND** cards overlap slightly with the center card highest
- **AND** each card is rotated to follow the arc curve

#### Scenario: Hand fan sizing

- **WHEN** displaying the player's hand
- **THEN** cards are displayed at full size (larger than opponent cards)
- **AND** the fan adapts to the number of cards (more cards = tighter spacing)

#### Scenario: Hand fits screen width

- **WHEN** the player has many cards
- **THEN** card spacing automatically tightens to fit within the viewport width
- **AND** cards remain accessible and visible

#### Scenario: Player hand fixed to viewport bottom

- **WHEN** displaying the player's hand on mobile
- **THEN** the hand is anchored to the bottom of the viewport
- **AND** remains accessible regardless of screen size

#### Scenario: Player number label

- **WHEN** the game is in a gameplay state
- **THEN** a centered label "You are player number N" SHALL be displayed below the card fan
- **AND** N corresponds to the player's 1-indexed position in the turn order

### Requirement: Opponent Display

The system SHALL display opponents around the edge of the viewport with circular avatars, each showing a numbered position badge at the top-left.

#### Scenario: Opponent positioning

- **WHEN** there are N opponents (excluding current player)
- **THEN** opponents are displayed in a horizontal row at the top of the game area
- **AND** opponents are evenly spaced across the row
- **AND** each opponent is displayed as a circular avatar
- **AND** each opponent's avatar has a small numbered badge at its top-left indicating their turn order position

#### Scenario: Opponent avatar display

- **WHEN** displaying an opponent
- **THEN** their animal emoji avatar is shown in a circle
- **AND** their name is displayed in a rounded box that overlaps the avatar's bottom edge
- **AND** the name box has a copper border and felt-dark background
- **AND** the name box has a higher z-index than the avatar

### Requirement: Opponent UNO Indicator

The system SHALL display an "UNO!" indicator overlaid on opponent avatars when they have exactly 1 card.

#### Scenario: Indicator appears at 1 card

- **WHEN** an opponent's card count is exactly 1
- **THEN** a bold "UNO!" text indicator is displayed directly over their avatar
- **AND** the indicator is always visible (not hover-triggered)

#### Scenario: Indicator disappears when card count changes

- **WHEN** an opponent's card count changes from 1 to any other number
- **THEN** the "UNO!" indicator is removed

#### Scenario: Indicator styling and animation

- **WHEN** the "UNO!" indicator is displayed
- **THEN** it uses a highly visible styling (e.g., strong shadow or contrasting stroke) to stand out over the avatar
- **AND** it maintains the existing bouncing animation to draw attention

### Requirement: Opponent Chat Balloon

The system SHALL display temporary chat balloons above opponent avatars when they send a message.

#### Scenario: Balloon appearance on message

- **WHEN** an opponent sends a chat message
- **THEN** a chat balloon containing the message text appears above their avatar
- **AND** the balloon uses a smooth fade-in animation (no bouncing)
- **AND** the balloon text is easily readable against the background

#### Scenario: Balloon positioning

- **WHEN** the chat balloon is displayed
- **THEN** it uses CSS anchor positioning (or fallback absolute positioning) to anchor above and slightly to the right of the avatar, pointing down toward the player

#### Scenario: 10-second fade out per message

- **WHEN** a chat message has been visible for the configured duration (default: 10 seconds)
- **THEN** that specific message is removed from the balloon
- **AND** if a message that will disappear is the only one remaining in the chat balloon, the balloon itself fades-out with the message

#### Scenario: Appending messages within 10-second window

- **WHEN** an opponent sends a new message within 10 seconds of their previous message
- **THEN** the new message text is appended beneath the existing active chat balloon
- **AND** the new message starts its own independent 10-second fade-out timer

### Requirement: Opponent Card Count

The system SHALL display the number of cards each opponent holds using card back images in a fan formation.

#### Scenario: Card count fan display

- **WHEN** an opponent has N cards (any number)
- **THEN** a fan of N card backs is displayed below their avatar
- **AND** all cards are shown in a tight fan (no badge for large counts)
- **AND** cards rotate from a common pivot point (center bottom)
- **AND** the fan has a parabolic vertical offset (center cards slightly higher)

#### Scenario: Card fan arc

- **WHEN** displaying the card count fan
- **THEN** cards rotate up to 90 degrees total (spread across all cards)
- **AND** each card rotates around its bottom center pivot point
- **AND** cards overlap tightly (approximately -10px margin between cards)

### Requirement: Current Turn Indicator

The system SHALL visually highlight the player whose turn it is.

#### Scenario: Current turn highlight

- **WHEN** it is a player's turn
- **THEN** their avatar has a golden border
- **AND** their avatar has a golden glow effect
- **AND** the highlight is clearly visible to all players

#### Scenario: Self turn indicator

- **WHEN** it is the current player's own turn
- **THEN** their hand area is subtly highlighted
- **AND** a visual cue indicates they should play

### Requirement: Table Center Display

The system SHALL display the deck and discard pile in the center of the game area.

#### Scenario: Deck display

- **WHEN** the game is playing
- **THEN** the deck is shown as a stack of face-down cards (card backs)
- **AND** the deck appears as a pile (slight offset to show depth)
- **AND** on desktop (≥768px), cards are displayed at 130x195px (~60% larger)
- **AND** on mobile (<768px), cards are displayed at 80x120px

#### Scenario: Discard pile display

- **WHEN** the game is playing
- **THEN** the discard pile shows the top card face-up
- **AND** previous cards are visible underneath with random rotation (up to +/-30 degrees)
- **AND** previous cards have small random position offsets (organic pile look)
- **AND** transform values for currently visible discard cards remain stable while those cards stay visible
- **AND** cards that leave the visible discard subset are pruned from transform history
- **AND** cards that later re-enter visibility receive newly generated random transform values
- **AND** on desktop (≥768px), cards are displayed at 130x195px (~60% larger)
- **AND** on mobile (<768px), cards are displayed at 80x120px

#### Scenario: Wild card on discard with chosen color

- **WHEN** the top discard card is a wild card with an assigned color
- **THEN** the card is rendered using the `WildCardSvg` component
- **AND** the `chosen-{color}` CSS class is applied
- **AND** all quadrants except the chosen color appear grayscale

### Requirement: Room page header layout

The system SHALL display the room header with game title, room code, connection status, mute toggle, and leave button.

#### Scenario: Header visible on desktop during gameplay

- **WHEN** the viewport is at or above the `md` breakpoint
- **THEN** the header is rendered inline at the top of the page (current behavior, unchanged)

#### Scenario: Header hidden on mobile during gameplay

- **WHEN** the game status is `PLAYING`, `PAUSED_WAITING_PLAYER`, `ROUND_ENDED`, or `ENDED`
- **AND** the viewport is below the `md` breakpoint
- **THEN** the header content is rendered inside the top `Drawer` component
- **AND** the header is NOT rendered inline on the page

#### Scenario: Header visible on mobile during lobby

- **WHEN** the game status is `LOBBY`
- **AND** the viewport is below the `md` breakpoint
- **THEN** the header is rendered inline at the top of the page (current behavior, unchanged)

### Requirement: Responsive Layout

The system SHALL adapt the game board to different screen sizes.

#### Scenario: Mobile layout

- **WHEN** viewport width is less than 768px
- **THEN** opponent avatars are positioned at the top of the screen
- **AND** the table center is in the middle
- **AND** the player's hand is at the bottom with easy thumb access

#### Scenario: Desktop layout

- **WHEN** viewport width is 768px or greater
- **THEN** opponents can be spread more widely
- **AND** more cards can be visible in the player's hand without overlap compression
- **AND** the table center has additional bottom padding (200px) to shift piles upward for better visual prominence

### Requirement: Waiting for Player Modal

The system SHALL display a modal overlay when the game is paused due to player disconnection.

#### Scenario: Modal appears on pause

- **WHEN** the game status changes to `PAUSED_WAITING_PLAYER`
- **THEN** all players see a modal: "Game paused — waiting for a player to rejoin"
- **AND** the modal displays the name(s) and avatar(s) of disconnected player(s)
- **AND** the game board is visible but non-interactive behind the modal

#### Scenario: Host controls in modal

- **WHEN** the host views the Waiting for Player modal
- **THEN** a "Continue without [player name]" button is shown for each disconnected player
- **AND** clicking the button triggers the orphan hand removal flow

#### Scenario: Guest view of modal

- **WHEN** a non-host player views the Waiting for Player modal
- **THEN** they see the disconnected player information
- **AND** they do NOT see the "Continue without" buttons
- **AND** they see a message indicating the host will resolve the situation

#### Scenario: Modal dismisses on resume

- **WHEN** all orphan hands are resolved (replaced or removed)
- **AND** the game status returns to `PLAYING` or `ROUND_ENDED` (restored from `statusBeforePause`)
- **THEN** the modal closes automatically
- **AND** the appropriate UI is restored (gameplay or round-end modal)

### Requirement: Opponent score display

The system SHALL display each opponent's cumulative score next to their avatar during multi-round games.

#### Scenario: Score shown below opponent name

- **WHEN** the game is a multi-round game (`scoreLimit !== null`)
- **AND** an opponent's score is available in `gameStateMap.scores`
- **THEN** the opponent's cumulative score is displayed below their name in the `OpponentIndicator` component
- **AND** the score is formatted as a number followed by "pts" (e.g., "42 pts")

#### Scenario: Score hidden in single-round games

- **WHEN** the game is a single-round game (`scoreLimit === null`)
- **THEN** no score is displayed on opponent indicators

#### Scenario: Score of zero

- **WHEN** a multi-round game has just started (round 1, no rounds completed)
- **THEN** opponent scores display "0 pts"

### Requirement: Player score display

The system SHALL display the current player's own cumulative score in their hand area during multi-round games.

#### Scenario: Player score in header area

- **WHEN** the game is a multi-round game (`scoreLimit !== null`)
- **THEN** the player's cumulative score is displayed near the turn indicator in the `PlayerHand` area
- **AND** the score is formatted consistently with opponent scores (e.g., "42 pts")

#### Scenario: Player score hidden in single-round games

- **WHEN** the game is a single-round game (`scoreLimit === null`)
- **THEN** no score is displayed in the player's hand area

### Requirement: Round end modal

The system SHALL display a modal when a round ends in a multi-round game, showing round results and standings.

#### Scenario: Round end modal appears

- **WHEN** the game status changes to `ROUND_ENDED`
- **THEN** all players see a modal displaying round results
- **AND** the game board is visible but non-interactive behind the modal

#### Scenario: Round end modal content

- **WHEN** the round end modal is displayed
- **THEN** it shows the round winner's name
- **AND** it shows the points gained this round by the winner
- **AND** it shows the current standings (all players sorted by cumulative score, descending)
- **AND** it shows the configured score limit target

#### Scenario: Host controls in round end modal

- **WHEN** the host views the round end modal
- **THEN** a "Next Round" button is displayed
- **AND** clicking the button triggers the round initialization flow

#### Scenario: Guest view of round end modal

- **WHEN** a non-host player views the round end modal
- **THEN** they see the round results and standings
- **AND** they do NOT see the "Next Round" button
- **AND** they see a message indicating the host will start the next round

### Requirement: Game end modal with standings

The system SHALL display final standings in the game end modal for multi-round games.

#### Scenario: Multi-round game end modal

- **WHEN** the game status changes to `ENDED` in a multi-round game
- **AND** a player has reached the score limit
- **THEN** the modal shows the overall winner's name
- **AND** the modal shows final standings with all players' cumulative scores sorted descending
- **AND** the modal includes a "Back to Lobby" action

#### Scenario: Single-round game end modal unchanged

- **WHEN** the game status changes to `ENDED` in a single-round game (`scoreLimit === null`)
- **THEN** the existing game end modal behavior is preserved (win/loss message, no scores)

#### Scenario: Insufficient players game end modal

- **WHEN** the game ends with `endType` = `INSUFFICIENT_PLAYERS`
- **THEN** the modal displays "Game Ended" with a "Not enough players to continue" message
- **AND** no winner is declared
- **AND** the modal includes a "Back to Lobby" action

### Requirement: Card click interaction

The system SHALL allow the current player to click cards in their hand to play them.

#### Scenario: Clicking a playable card

- **WHEN** it is the player's turn and they click a card that is playable
- **THEN** a wild opens the color picker and an enabled non-final seven opens the opponent picker
- **AND** all other playable cards, including a final seven, submit immediately

#### Scenario: Clicking an unplayable card

- **WHEN** the player clicks a card that is not playable against the current top discard card or pending penalty
- **THEN** no action is submitted
- **AND** the card does not respond to the click

#### Scenario: Clicking a card when not your turn

- **WHEN** the player clicks a card when it is not their turn
- **THEN** no action is submitted and no picker opens

### Requirement: Unplayable card visual distinction

The system SHALL visually distinguish cards that cannot be played on the current turn.

#### Scenario: Unplayable cards dimmed

- **WHEN** it is the player's turn
- **THEN** cards that do not match the top discard card's color or symbol (and are not wild) are visually dimmed
- **AND** dimmed cards have reduced opacity or a desaturated appearance

#### Scenario: All cards normal when not your turn

- **WHEN** it is not the player's turn
- **THEN** all cards in the player's hand are displayed at normal opacity
- **AND** no playability distinction is shown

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

### Requirement: Card hover and click feedback

The system SHALL provide visual feedback when interacting with cards.

#### Scenario: Playable card hover

- **WHEN** the player hovers over a playable card on their turn
- **THEN** the card lifts up (existing translateY hover effect)
- **AND** the cursor shows as pointer

#### Scenario: Unplayable card hover

- **WHEN** the player hovers over an unplayable card on their turn
- **THEN** the card does not lift up
- **AND** the cursor shows as not-allowed

### Requirement: Track last played card provenance

The system SHALL track which player most recently played a card to enable provenance-based animations.

#### Scenario: Set lastPlayedBy on card play

- **WHEN** the host processes a valid `PLAY_CARD` action
- **THEN** the `lastPlayedBy` field in game state SHALL be set to the client ID of the player who played the card
- **AND** this value SHALL be synced to all connected clients via Yjs

#### Scenario: Initial lastPlayedBy value

- **WHEN** a new game or round is initialized
- **THEN** `lastPlayedBy` SHALL be `null` (the initial card is revealed, not played)

#### Scenario: Expose lastPlayedBy via hook

- **WHEN** a component calls `useGameState()`
- **THEN** the hook SHALL return `lastPlayedBy` as `number | null`

### Requirement: Discard pile entrance animation

The system SHALL animate newly played cards when they appear on the discard pile based on who played them.

#### Scenario: Opponent card entrance from top

- **WHEN** an opponent plays a card that becomes the new top card on the discard pile
- **THEN** the card animates entrance using the `enterFromTop` keyframe
- **AND** the animation starts with `opacity: 0` and `translateY(-30vh)`
- **AND** the opacity reaches `1` at 50% of the animation duration
- **AND** the card ends at its final transform position from `transformsById`
- **AND** the animation duration is 600ms with ease-out timing

#### Scenario: Current player card entrance from bottom

- **WHEN** the current player plays a card that becomes the new top card on the discard pile
- **THEN** the card animates entrance using the `enterFromBottom` keyframe
- **AND** the animation starts with `opacity: 1` and `translateY(40vh)`
- **AND** the card ends at its final transform position from `transformsById`
- **AND** the animation duration is 600ms with ease-out timing

#### Scenario: Previous cards remain static

- **WHEN** a new card is added to the discard pile
- **THEN** cards already in the visible discard pile do not animate
- **AND** only the top card (most recently played) receives the entrance animation

#### Scenario: No animation when lastPlayedBy is null

- **WHEN** the discard pile is displayed but `lastPlayedBy` is `null`
- **THEN** no entrance animation is applied to any card
- **AND** cards are displayed with their static transforms only

#### Scenario: Entrance rotation is random

- **WHEN** a card receives an entrance animation
- **THEN** the starting rotation is a random value between -420° and 420°
- **AND** the rotation value is set via CSS variable `--entrance-rotation-start`
- **AND** the final rotation uses the value from `transformsById` via CSS variable `--final-rotation`

#### Scenario: Final position uses existing transforms

- **WHEN** a card receives an entrance animation
- **THEN** the final `translateX` and `translateY` values use the offsets from `transformsById`
- **AND** the values are set via CSS variables `--final-offset-x` and `--final-offset-y`

### Requirement: Disconnected Player Indicator

The system SHALL visually indicate disconnected opponents on the game board.

#### Scenario: Opponent disconnect indicator

- **WHEN** a locked opponent loses their awareness connection
- **AND** the game is in `PAUSED_WAITING_PLAYER` status
- **THEN** the opponent's avatar is dimmed or greyed out
- **AND** a disconnection icon (e.g., a broken link or X) is overlaid on their avatar

#### Scenario: Reconnected/replaced player indicator

- **WHEN** a replacement player takes over an orphaned hand
- **THEN** the avatar updates to show the new player's name and avatar
- **AND** the dimming/disconnect indicator is removed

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

### Requirement: Seven Swap opponent picker

The active player SHALL choose an eligible opponent in a private modal before submitting a non-final seven with Seven Swap enabled. The modal MUST allow cancellation of the play and MUST provide no way to play the seven while keeping the hand.

#### Scenario: Choose a player

- **WHEN** the opponent picker opens
- **THEN** the board remains visible behind it and the hand, discard and turn remain unchanged
- **AND** each connected opponent in the current turn order appears once with avatar, player number, name and public card count
- **AND** the player cannot select themselves, a disconnected player or a bystander
- **AND** all choices are reachable on mobile and desktop using touch, pointer or keyboard

#### Scenario: Confirm even in a two-player game

- **WHEN** the player selects an opponent, including the sole opponent in a two-player game
- **THEN** the dialog closes and exactly one play is submitted for that seven and opponent

#### Scenario: Cancel or interrupt selection

- **WHEN** the player cancels, presses Escape, clicks the backdrop, or the game pauses or leaves their turn during selection
- **THEN** the picker closes without submitting a play or changing either hand
- **AND** resuming play requires a fresh selection

### Requirement: Display exchanged hands

The board SHALL reflect each swap using the final hands and counts from the host.

#### Scenario: A one-card hand changes owner

- **WHEN** a player with several cards swaps with an opponent holding one card and gives them at least two cards
- **THEN** each participant sees their new hand and opponents see the updated card fans and UNO indicators
- **AND** the seven appears as the initiator's discard without a draw trail, draw sound or skipped-turn indication from the exchange

### Requirement: Display rotated hands

The board SHALL immediately reflect the confirmed Zero Swap hands and counts on desktop and mobile.

#### Scenario: One-card hand changes owner

- **WHEN** a rotation moves a one-card hand to another player
- **THEN** each player sees their new hand and opponents' card fans and UNO indicators reflect the new owners
- **AND** the zero appears as the initiating player's discard without a draw animation, draw sound or skipped-turn indication from the rotation

### Requirement: Local Zero Swap transfer label

For each new live rotation, each participant SHALL see the exact text of their own outgoing transfer message above their hand for two seconds using the `SKIPPED` label's styling and fade animation. The label MUST remain independent of chat delivery and MUST allow play to continue immediately.

#### Scenario: Sender sees the destination of their hand

- **WHEN** Alice gives her hand to Bob and receives Carol's hand
- **THEN** Alice sees `🫴➡️Bob` locally in the usual `SKIPPED` position even if chat is unavailable
- **AND** the transfer is announced accessibly without indicating a missed turn

#### Scenario: Next player also sees their transfer

- **WHEN** the local player is active while their transfer label is visible
- **THEN** the label appears above `Your Turn!` and both remain readable without covering chat or playable controls on mobile and desktop
- **AND** when the label fades the turn cue remains if the player is still active

#### Scenario: Rapid consecutive rotations

- **WHEN** another rotation is confirmed before the previous label expires
- **THEN** the newest transfer replaces the previous label and receives its own full two seconds

#### Scenario: No false or historical label

- **WHEN** a zero opens or wins a round, a play is rejected, Zero Swap is off or absent, or only a Seven Swap occurs
- **THEN** no Zero Swap label is triggered
- **AND** joining, resuming, reconnecting or seeing the same rotation again never replays the label
