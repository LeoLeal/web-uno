# Spec Delta

## ADDED Requirements

### Requirement: Automatic Seven Swap reactions

For each newly confirmed live swap, the initiating player and the chosen opponent SHALL each send 🔄 through their own connected chat client once. Other players MUST send no automatic reaction to the exchange.

#### Scenario: Participants and observers

- **WHEN** Alice swaps hands with Bob while Charlie watches
- **THEN** Alice sees 🔄 from Bob, Bob sees 🔄 from Alice and Charlie sees 🔄 from each
- **AND** usual message expiry, appending and mute behavior apply without disturbing chat drafts, focus or the mobile drawer

#### Scenario: No completed exchange

- **WHEN** a selection is canceled, a play is rejected, a seven opens or wins a round, or the rule is disabled or absent
- **THEN** no swap reaction is sent

#### Scenario: Live and historical outcomes

- **WHEN** a client observes the same exchange again, joins a game, resumes or reconnects
- **THEN** it sends no duplicate or historical reaction
- **AND** each distinct new live exchange involving that player still triggers its own reaction, including consecutive swaps between the same participants

#### Scenario: Unavailable chat

- **WHEN** a participant cannot send a reaction at the time of the swap
- **THEN** gameplay continues without waiting, undoing the exchange or retrying the reaction later
