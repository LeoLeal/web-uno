# Spec Delta

## MODIFIED Requirements

### Requirement: Lobby Header Display

The system SHALL display the Room ID in a readable format in the lobby header. Wherever the room header appears, the room code SHALL be a keyboard-accessible button whose hint identifies the available action.

#### Scenario: Display Format

- **WHEN** in a room with ID `happy-lions-42`
- **THEN** the header displays `Happy Lions [42]`

#### Scenario: Copy Room URL Hint

- **WHEN** the browser lacks native sharing or reports that it cannot share the invitation
- **THEN** the room code shows "(Click to copy URL)" as the interaction hint

#### Scenario: Share Room URL Hint

- **WHEN** the browser supports native sharing of the invitation
- **THEN** the room code shows "(Click to share URL)" as the interaction hint

## ADDED Requirements

### Requirement: Room invitation sharing

Activating the room code in the lobby, desktop game header, or mobile gameplay drawer SHALL request native sharing of the invitation when supported. The system SHALL attempt to copy only the full current URL when sharing is unavailable or fails, except when the share request is aborted.

#### Scenario: Share a room invitation

- **GIVEN** the browser supports sharing the invitation
- **WHEN** the player activates the room code
- **THEN** the system requests native sharing with title "P2P Uno", text "Join my Uno game!", and the full current room URL
- **AND** a successful share leaves the clipboard unchanged by the app

#### Scenario: Cancel native sharing

- **WHEN** the player dismisses the share sheet or the browser reports an aborted share
- **THEN** the app leaves the clipboard untouched and shows no error

#### Scenario: Native sharing is unavailable

- **GIVEN** native sharing is absent or the browser reports that the invitation is unsupported
- **WHEN** the player activates the room code
- **THEN** the app attempts to copy only the full current room URL without opening a share sheet

#### Scenario: Native sharing fails

- **WHEN** the share request fails for a reason other than an abort
- **THEN** the app attempts to copy only the full current room URL

#### Scenario: Clipboard access is unavailable

- **WHEN** the browser lacks clipboard support or denies the copy attempt
- **THEN** the app prompts the player to copy the URL from the browser address bar
