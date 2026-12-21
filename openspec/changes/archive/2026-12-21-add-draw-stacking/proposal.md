# Proposal

## Why

The lobby already advertises Draw Stacking, but the engine automatically deals penalties and skips the recipient. When players can choose to take a penalty, waiting only for players who can stack would reveal their options. With Force Play enabled, the game can resolve an unavoidable penalty immediately.

## What Changes

- Enable the existing host setting, off by default. Preserve current gameplay when the setting is off or absent.
- Once play starts, show settings at the bottom-left of the play area, below both piles and above the player's hand. The first row shows starting hand size and score mode. A second row directly below contains tappable icons for enabled house rules, each opening its description. Omit the second row when no house rules are enabled.
- Name the variant “Equal-or-higher stacking” in both the lobby and board descriptions. Show a separate tappable warning beside its icon only when Draw Stacking is on and Force Play is off: “Automatic penalty draws are disabled. Tap the draw pile to take the full penalty, even if you can't stack.”
- Allow any +2 or a Wild +4 over a pending +2, and only a Wild +4 over a pending +4. Add each card's value to the total.
- With Draw Stacking on and Force Play off, always wait for the recipient to stack or manually take the full penalty, including on an opening +2.
- With both rules on, require a legal reply whenever possible. Otherwise, automatically deal the accumulated penalty and skip the recipient. Apply this check at the start of a stack and after every reply, including on an opening +2.
- Show the total to everyone and legal choices only to the acting player. Report one penalty when cards are dealt.
- When a draw card empties a hand, settle the total before scoring and end the round without another turn.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-settings`: Enable the existing opt-in rule and share its mechanics across the lobby and board.
- `gameplay-card-play`: Define equal-or-higher responses, accumulation and penalty draws.
- `gameplay-wild-cards`: Preserve color selection and apply the stacking and Force Play rules to Wild +4.
- `gameplay-turns`: Determine when the recipient responds or automatically draws and loses their turn.
- `gameplay-actions`: Align local and host validation, including Force Play.
- `game-engine`: Synchronize pending totals, handle opening cards, and publish resolved outcomes.
- `gameplay-win-condition`: Settle a winning stack before computing results.
- `game-board-ui`: Show active settings, rule tooltips and the conditional manual-draw warning alongside the pending total, private choices and resolved feedback.

## Impact

Changes span the room page, settings registry, game hooks, shared rule helpers, draw feedback and board components. Reuse existing actions and the host's deck. Peers need stacking support to play with the rule enabled. No new service or dependency is required. Follow `AGENTS.md` for implementation and regression coverage.
