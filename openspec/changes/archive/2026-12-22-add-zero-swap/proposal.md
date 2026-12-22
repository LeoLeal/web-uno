# Proposal

## Why

The lobby lists Zero Swap, but hosts cannot enable it. When every hand moves at once, players need to see where their cards went, including their own transfer, which they cannot see in opponent chat balloons.

## What Changes

- Let hosts enable Zero Swap independently. Keep ordinary gameplay unchanged when the setting is off or absent.
- After a legal non-final zero, pass every remaining hand one seat in the current direction, then advance the turn normally. An opening zero has no effect and a final zero wins immediately.
- After confirmation, each participant sends `🫴➡️Bob` with their own recipient's name. Show the identical text locally above the sender's hand for two seconds using the `SKIPPED` animation. Keep `Your Turn!` visible for the next player.
- Preserve Seven Swap, scoring, ordinary play validation and existing chat behavior. Suppress duplicate and historical feedback.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-settings`: Activate the existing optional rule and explain its behavior.
- `gameplay-card-play`: Define the rotation, direction, turn and opening and winning cases.
- `gameplay-actions`: Validate the full set of hands and clarify how irrelevant targets are handled.
- `game-engine`: Commit the rotation atomically and publish one identifiable outcome for all participants.
- `room-chat`: Send one recipient-specific message per connected participant.
- `game-board-ui`: Reflect the new hands and show each sender their own temporary transfer label.

## Impact

Changes affect the existing settings registry, host engine, shared swap history, room reactions and player hand display. The existing play action and chat transport suffice. No new dependency or server change is required. Implementation and tests follow [AGENTS.md](../../../AGENTS.md).
