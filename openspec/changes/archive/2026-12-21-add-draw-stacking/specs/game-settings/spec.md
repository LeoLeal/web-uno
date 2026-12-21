# Spec Delta

## MODIFIED Requirements

### Requirement: Implemented rules registry

The system SHALL maintain an `IMPLEMENTED_RULES` set listing house rule keys that have engine-side implementations.

#### Scenario: Registry contains only implemented rules

- **WHEN** `IMPLEMENTED_RULES` is accessed
- **THEN** it SHALL contain only house rule keys with functional engine support
- **AND** it SHALL include `forcePlay` and `drawStacking`

#### Scenario: Registry is extensible

- **WHEN** a new house rule is implemented in the engine
- **THEN** its key SHALL be added to `IMPLEMENTED_RULES`
- **AND** no component changes are required to enable its toggle

## ADDED Requirements

### Requirement: Optional Draw Stacking setting

The host SHALL be able to enable Draw Stacking independently of Force Play before a game. Standard gameplay MUST remain the default.

#### Scenario: Configure stacking

- **WHEN** the host opens House Rules
- **THEN** Draw Stacking is interactive and its help explains equal-or-higher replies, taking the total and the Force Play restriction
- **AND** saving the enabled rule updates the lobby summary for all players

#### Scenario: Explain the equal-or-higher variant

- **WHEN** a player reads Draw Stacking help in the lobby or opens its enabled rule icon during a game
- **THEN** the description explicitly names “Equal-or-higher stacking” and explains that a +2 accepts a +2 or +4, while a +4 accepts only a +4
- **AND** it explains that each reply adds to the total passed to the next player
- **AND** it states that Force Play requires stacking when possible and automatically deals the total otherwise
- **AND** it omits bluffing advice and keeps the manual-draw warning separate

#### Scenario: Standard gameplay

- **WHEN** the setting is absent, off or reset to defaults and saved
- **THEN** players see "No stacking" and the game retains existing penalties, turn order, card matching, Force Play, feedback and scoring
- **AND** no stacking decision or pending amount appears
