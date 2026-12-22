# Spec: Room Chat

## Purpose

Defines the text-based chat functionality that allows players to communicate during both the pre-game Lobby phase and the active game. The system relies on WebSocket pub/sub mechanics for ephemeral message delivery.

## Requirements

### Requirement: Connect to Chat Network

The system SHALL securely establish a secondary WebSocket connection separate from the game document for ephemeral messaging.

#### Scenario: Successful Chat Connection

- **WHEN** a player successfully connects to the game room via `useRoom` and `isSynced` is true
- **THEN** the system automatically connects a WebSocket to the signaling server and subscribes to the `[room-id]-chat` topic

### Requirement: Link Game Identity to Chat Messages

The system SHALL ensure that chat messages can only be displayed if attributed to players currently verified in the game room.

#### Scenario: Message Identity Inclusion

- **WHEN** a player publishes a chat message to the WebSocket topic
- **THEN** the message payload MUST contain their Yjs game `clientId`
- **AND** receiving clients MUST map that `clientId` to the Yjs `awareness` state

#### Scenario: Rejecting Invalid Identities

- **WHEN** a client receives a chat message with a `clientId` that is not present in the game room
- **THEN** the client MUST ignore the message

### Requirement: Display Ephemeral Chat Messages

The system SHALL display text messages in real-time without persisting them.

#### Scenario: Receiving and Rendering a Message

- **WHEN** a client receives a valid text message over the WebSocket topic
- **THEN** the system displays the message in a chat balloon above the sender's avatar
- **AND** the balloon fades in without bouncing

#### Scenario: Appending Consecutive Messages

- **WHEN** an opponent sends a new message within 10 seconds of their previous message
- **THEN** the new message text is appended to their existing chat balloon (e.g., separated by a newline or space)
- **AND** the new message starts its own independent 10-second fade-out timer

#### Scenario: Message Fade Out

- **WHEN** a specific chat message has been visible for the configured duration (default: 10 seconds)
- **THEN** that message is removed from the balloon
- **AND** if a message that will disappear is the only one remaining in the chat balloon, the balloon itself fades-out with the message

#### Scenario: Ephemeral Cleanup

- **WHEN** the player leaves the room or refreshes the page
- **THEN** all previous chat messages are destroyed and cannot be recovered

### Requirement: Send Ephemeral Chat Messages

The system SHALL allow players to send messages using a centered input field.

#### Scenario: Chat Input UI

- **WHEN** the game is playing on a desktop viewport (≥ `md` breakpoint)
- **THEN** a centered textarea input with a send button is displayed above the player's hand and the "Your Turn!" label

#### Scenario: Chat Input UI on mobile

- **WHEN** the game is playing on a mobile viewport (< `md` breakpoint)
- **THEN** the chat input is rendered inside the top drawer, below the header content
- **AND** it is NOT rendered above the player's hand

#### Scenario: Auto-retract drawer on send (mobile)

- **WHEN** the player sends a chat message via the drawer on mobile
- **THEN** the drawer automatically retracts (closes) after the message is sent

#### Scenario: Virtual keyboard dismisses on mobile send

- **WHEN** the player sends a chat message via the drawer on mobile
- **THEN** the mobile chat input field loses focus
- **AND** the virtual keyboard is dismissed

#### Scenario: Sending and Clearing Input

- **WHEN** the player types a message and clicks send (or presses Enter)
- **THEN** the message is broadcasted to the room over the WebSocket
- **AND** the input field is immediately cleared
- **AND** the player's own message is displayed above their avatar area (or handled appropriately by the UI)

### Requirement: Play sound on incoming chat message

The system SHALL play an audio notification when a chat message is received from another player.

#### Scenario: Incoming message plays chat-pop sound

- **WHEN** a valid chat message is received from a player whose `clientId` differs from the local player's `clientId`
- **AND** the game audio is not muted (`isMuted` is `false`)
- **THEN** the system SHALL play the `/sounds/chat-pop.mp3` audio file

#### Scenario: Own messages do not trigger sound

- **WHEN** a chat message is received whose `clientId` matches the local player's `clientId`
- **THEN** no chat-pop sound SHALL be played

#### Scenario: Muted state suppresses chat-pop sound

- **WHEN** a valid chat message is received from another player
- **AND** the game audio is muted (`isMuted` is `true`)
- **THEN** no chat-pop sound SHALL be played

### Requirement: Automatic draw penalty reactions

For each newly applied Draw Two or Wild Draw Four penalty, the initiating player's client SHALL send 😈 and the affected player's client SHALL send 😭 through room chat when connected. Each client MUST send only its own reaction, once per penalty.

#### Scenario: Played draw penalty

- **WHEN** Alex plays a Draw Two or Wild Draw Four against Sam and the penalty takes effect
- **THEN** Alex sees 😭 above Sam and Sam sees 😈 above Alex
- **AND** other players see both reactions above the respective senders
- **AND** neither participant sees their own reaction

#### Scenario: Opening Draw Two

- **WHEN** a Draw Two is revealed at the start of a live round and imposes a penalty
- **THEN** the affected player sends 😭 once
- **AND** nobody sends 😈 because no player played the card

#### Scenario: No reaction for other actions

- **WHEN** a player draws voluntarily, plays Skip or Reverse, or submits a rejected action
- **THEN** no automatic chat reaction is sent

#### Scenario: Existing chat behavior

- **WHEN** a reaction arrives while a previous message from that sender is visible
- **THEN** the balloon appends the reaction with its own normal expiry and respects the viewer's mute setting
- **AND** automatic reactions leave draft text, keyboard focus and mobile drawer state unchanged

#### Scenario: Repeated observations and unavailable chat

- **WHEN** the same penalty is observed again or a client reconnects after missing it
- **THEN** the client sends no duplicate or historical reaction
- **AND** chat unavailability never delays gameplay or suppresses board feedback

### Requirement: Automatic Seven Swap reactions

For each newly confirmed live Seven Swap, the initiating player and the chosen opponent SHALL each send 🔄 through their own connected chat client once. Other players MUST send no automatic reaction to the exchange.

#### Scenario: Participants and observers

- **WHEN** Alice swaps hands with Bob by playing a seven while Charlie watches
- **THEN** Alice sees 🔄 from Bob, Bob sees 🔄 from Alice and Charlie sees 🔄 from each
- **AND** usual message expiry, appending and mute behavior apply without disturbing chat drafts, focus or the mobile drawer

#### Scenario: No completed exchange

- **WHEN** a selection is canceled, a play is rejected, a seven opens or wins a round, or the rule is disabled or absent
- **THEN** no Seven Swap reaction is sent

#### Scenario: Live and historical outcomes

- **WHEN** a client observes the same exchange again, joins a game, resumes or reconnects
- **THEN** it sends no duplicate or historical reaction
- **AND** each distinct new live exchange involving that player still triggers its own reaction, including consecutive swaps between the same participants

#### Scenario: Unavailable chat

- **WHEN** a participant cannot send a reaction at the time of the swap
- **THEN** gameplay continues without waiting, undoing the exchange or retrying the reaction later

### Requirement: Automatic Zero Swap messages

For each newly confirmed live rotation, every participant's connected client SHALL send exactly one `🫴➡️<recipient name>` message under its own identity using the name of the player who received its hand. The emojis and name MUST be joined without added spaces. The arrow MUST remain right-facing in either direction. No card details or additional swap reactions SHALL be sent.

#### Scenario: Three transfers

- **WHEN** Alice gives her hand to Bob, Bob to Carol and Carol to Alice
- **THEN** Alice sends `🫴➡️Bob`, Bob sends `🫴➡️Carol` and Carol sends `🫴➡️Alice`
- **AND** each player sees the other two messages above their respective senders and no chat balloon for their own message
- **AND** a bystander sends nothing

#### Scenario: Usual chat behavior

- **WHEN** a rotation message arrives while another message from the same sender is visible
- **THEN** it appends with its own normal expiry and respects the viewer's mute setting
- **AND** automatic messages preserve drafts, keyboard focus and mobile drawer state

#### Scenario: Fresh events only

- **WHEN** two distinct live rotations arrive together, even with identical recipients
- **THEN** each participant sends once per rotation in order
- **AND** repeated observations, initial sync, resume and reconnection never replay historical messages

#### Scenario: No rotation

- **WHEN** a zero opens or wins a round, is rejected, or Zero Swap is off or absent
- **THEN** no Zero Swap message is sent

#### Scenario: Chat unavailable

- **WHEN** a participant cannot send at the time of rotation
- **THEN** play and local transfer feedback continue without waiting for delivery or retrying later
