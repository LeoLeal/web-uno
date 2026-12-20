# Spec Delta

## ADDED Requirements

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
