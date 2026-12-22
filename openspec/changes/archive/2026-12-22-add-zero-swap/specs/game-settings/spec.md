# Spec Delta

## ADDED Requirements

### Requirement: Optional Zero Swap setting

The host SHALL be able to enable Zero Swap independently of other house rules before play. Only an explicit `true` setting SHALL activate it.

#### Scenario: Configure Zero Swap

- **WHEN** the host opens House Rules in a new room
- **THEN** Zero Swap is interactive, off by default and has no "Coming soon" label
- **AND** saving it enabled adds `0-Swap` to the shared lobby summary and shows the Zero Swap icon during play
- **AND** lobby and board help explain that a played zero passes all remaining hands in the direction of play unless the zero wins the round

#### Scenario: Ordinary games remain unchanged

- **WHEN** Zero Swap is absent, disabled or reset to defaults and saved
- **THEN** the summary entry and board icon are absent and zeros follow ordinary number-card rules
- **AND** there is no rotation, rotation outcome, automatic Zero Swap message or local transfer label
- **AND** card matching, turn progression, scoring, Force Play, Draw Stacking and Seven Swap retain their existing behavior
