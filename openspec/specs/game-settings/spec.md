# Game Settings Specification

## Purpose

Defines the default game settings, which options the host can change, and how players receive those settings.

## Requirements

### Requirement: Game settings type definition

The system SHALL define a GameSettings interface with all configurable options.

#### Scenario: Settings interface includes all options

- **WHEN** the GameSettings type is used
- **THEN** it includes `startingHandSize` with values 5, 7, or 10
- **AND** it includes `scoreLimit` with values 100, 200, 300, 500, positive infinity, or null
- **AND** it includes boolean flags: `drawStacking`, `jumpIn`, `zeroSwap`, `sevenSwap`, `forcePlay`, `multipleCardPlay`

### Requirement: Default settings configuration

The system SHALL provide a DEFAULT_SETTINGS constant representing standard Uno rules.

#### Scenario: Default values match standard rules

- **WHEN** DEFAULT_SETTINGS is accessed
- **THEN** `startingHandSize` is 7
- **AND** `scoreLimit` is null (single round)
- **AND** all boolean flags are false

### Requirement: Settings descriptions for tooltips

The system SHALL provide human-readable descriptions for each setting.

#### Scenario: Each setting has a description

- **WHEN** tooltip content is needed for a setting
- **THEN** a description is available that explains the setting's effect
- **AND** descriptions are concise and user-friendly

#### Scenario: Score mode description clarity

- **WHEN** tooltip content is shown for score limit settings
- **THEN** the description explicitly distinguishes `Single Round` from `Infinite`
- **AND** the description explains that `Infinite` keeps cumulative scoring without automatic match end

### Requirement: Settings stored in Yjs document

The system SHALL store game settings in the Yjs shared document for P2P synchronization.

#### Scenario: Settings map exists in document

- **WHEN** the game room is initialized
- **THEN** a 'gameSettings' map exists in the Yjs document

#### Scenario: Settings sync to all peers

- **WHEN** the host updates a setting
- **THEN** all connected peers receive the updated setting via Yjs replication

### Requirement: Host initializes default settings

The system SHALL initialize settings with defaults when the host creates a room.

#### Scenario: New room has default settings

- **WHEN** a host creates a new room
- **THEN** the gameSettings map is populated with DEFAULT_SETTINGS values

### Requirement: Settings hook for reading

The system SHALL provide a hook for components to read current settings.

#### Scenario: Hook returns current settings

- **WHEN** a component uses the settings hook
- **THEN** it receives the current GameSettings values
- **AND** the component re-renders when settings change

### Requirement: Settings hook for writing (host only)

The system SHALL provide a function for the host to update settings.

#### Scenario: Host can update settings

- **WHEN** the host calls the update function with new settings
- **THEN** the gameSettings map is updated in the Yjs document

#### Scenario: Settings updates are atomic

- **WHEN** the host updates multiple settings at once
- **THEN** all changes are applied in a single Yjs transaction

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

### Requirement: Optional Seven Swap setting

The host SHALL be able to enable Seven Swap independently of other house rules before play. Only an explicitly enabled setting SHALL activate the rule.

#### Scenario: Enable Seven Swap

- **WHEN** the host opens House Rules
- **THEN** Seven Swap is interactive, off by default and has no "Coming soon" label
- **AND** saving it enabled adds "7-Swap" to the lobby summary for all players and shows the Seven Swap icon during play
- **AND** the lobby and board help both explain that playing a seven requires exchanging the remaining hand with an opponent unless the seven wins the round

#### Scenario: Standard play remains available

- **WHEN** Seven Swap is absent, disabled or reset to defaults and saved
- **THEN** its summary entry and board icon are absent
- **AND** playing a seven follows ordinary number-card rules without a picker, exchange or swap reaction
- **AND** existing matching, Force Play, Draw Stacking, turn order and scoring rules still apply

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
