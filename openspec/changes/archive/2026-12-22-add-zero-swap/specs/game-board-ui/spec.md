# Spec Delta

## ADDED Requirements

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
