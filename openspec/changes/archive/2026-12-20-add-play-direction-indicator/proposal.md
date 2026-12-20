# Proposal

## Why

The board highlights the active player, but players have to remember which way turns advance. A persistent direction indicator makes the order clear after a Reverse, at the start of a round, and when rejoining a game.

## What Changes

- Center “PLAY DIRECTION” between two gold SVG arrows below the opponents and above the draw and discard piles.
- Show the active arrow at 100% opacity and the other at 33%. Emphasize the right arrow for clockwise play and the left arrow for counterclockwise play.
- Adapt arrow size to the viewport, transition opacity when direction changes, and provide the current direction as screen-reader text.
- Compact opponents on short screens and reserve space for the fixed hand, turn label, and desktop chat input.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-board-ui`: Display the synchronized play direction throughout gameplay.

## Impact

The room page will pass the existing `useGameState()` direction to `GameBoard`. The change adds a display component, SVG artwork, and tests following `AGENTS.md`. Turn rules, shared state, network messages, and dependencies stay unchanged.
