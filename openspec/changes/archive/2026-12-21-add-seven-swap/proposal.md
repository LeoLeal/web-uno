# Proposal

## Why

Seven Swap already appears in House Rules, but hosts cannot enable it and its help describes a discretionary swap. Hosts should be able to opt into a game where playing a non-final seven requires exchanging hands with an opponent, without risking a duplicated discard or changing standard play.

## What Changes

- Enable the existing Seven Swap toggle and explain the mandatory exchange and last-card exception. Keep the default off and treat a missing setting as off.
- When the current player selects a legal non-final seven, show an opponent picker like the wild color dialog. Choosing an opponent commits the play. Dismissing the dialog cancels it.
- Have the host validate the choice, discard the specific seven, then exchange the remaining hand with the chosen hand in one update. Advance normally, regardless of the target.
- A final seven wins immediately under the current scoring mode. An opening seven has no effect.
- After a confirmed swap, each participant sends 🔄 once through room chat when connected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-settings`: Make Seven Swap selectable and describe its default and exceptions.
- `game-board-ui`: Defer submission for opponent selection and reflect the exchanged hands.
- `gameplay-actions`: Carry and validate the chosen opponent in a single play action.
- `gameplay-card-play`: Define mandatory exchanges, final counts, normal turn progression and opening and winning exceptions.
- `game-engine`: Commit the discard, both hands, counts and a distinct swap outcome atomically.
- `room-chat`: Send each participant's reaction once per live exchange.

## Impact

The room page, game board, host engine and feedback hooks will use the existing settings, action queue, Yjs document and chat connection. The action gains an optional target ID; its presence is required only for enabled non-final sevens. Rooms enabling the rule need clients that support target selection. No new service, dependency or scoring mode is needed. Implementation and tests follow [AGENTS.md](../../../AGENTS.md).
