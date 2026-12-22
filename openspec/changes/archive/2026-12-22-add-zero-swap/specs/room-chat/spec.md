# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
