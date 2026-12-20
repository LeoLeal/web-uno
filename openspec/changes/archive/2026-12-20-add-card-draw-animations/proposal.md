# Proposal

## Why

Players can miss a forced draw because their hand grows and play moves past them in a single update. Showing where each card goes and who lost a turn makes the outcome clear without slowing down play.

## What Changes

- Animate each card actually drawn, face-down, from the deck to the local player's hand or the receiving opponent's avatar. Stagger multiple cards closely so they form a trail.
- Show `SKIPPED` in the affected player's turn indicator for Draw Two, Wild Draw Four and Skip.
- Automatically send 😈 from the player who imposed a draw penalty and 😭 from the recipient, once per penalty. Preserve opponent-only chat balloons. Voluntary draws and Skip send no reactions.
- Keep draw resolution automatic and gameplay interactive. Leave Reverse, play direction, scoring and win rules unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-engine`: Share the outcome of each resolved draw or eligible skip with all players, including the actual draw count and affected player.
- `game-board-ui`: Animate draws from each viewer's perspective and give the affected player a temporary `SKIPPED` indicator.
- `room-chat`: Send automatic draw penalty reactions through the existing room chat with each participant's own identity.

## Impact

The host engine and game state hooks will expose public feedback data through Yjs. The room page, board, deck, hand and opponent components will coordinate animations and reuse the existing chat connection. No new service, chat protocol or dependency is required. Implementation and tests follow `AGENTS.md`.
