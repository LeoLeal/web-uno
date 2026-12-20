# Design

## Context

`useGameState()` already exposes `direction` as `1 | -1`. The room page passes `currentTurn` and `turnOrder` to `GameBoard` but omits `direction`. `OpponentRow` can wrap, `TableCenter` reserves extra desktop space below the piles, and `PlayerHand` is fixed to the viewport.

## Goals / Non-Goals

**Goals:** Keep the visual and accessible indicators consistent with the shared direction, including on the first render of a restored round. Preserve space for the piles on short screens.

**Non-Goals:** Changing the turn engine, reordering opponents, predicting the next player, or introducing another shared or local state field.

## Decisions

1. **Pass direction through the existing board props.** Read `direction` in `app/room/page.tsx` and pass it through `GameBoard` to a presentational `PlayDirectionIndicator`. Keep the prop required and typed as `1 | -1`. Deriving direction from successive players is unreliable when a Skip jumps over a player or a two-player Reverse returns play to the same player.
2. **Keep the indicator in normal layout flow.** Place a centered, non-wrapping row after `OpponentRow` and before the flexible `TableCenter` wrapper. Use compact spacing in the opponent section so the indicator follows wrapped rows. Absolute positioning would require measuring the opponent area as it grows.
3. **Mirror one custom SVG asset.** Draw a bold right-facing arrow and mirror its left instance horizontally. Place the cream “PLAY DIRECTION” label between the gold arrows. Transition only arrow opacity over 200ms, with the active arrow at 100% and the inactive arrow at 33%. The right arrow corresponds to increasing turn-order indices (`1`), the left to decreasing indices (`-1`).
4. **Expose one accessible status.** Pair the visible label with a visually hidden direction suffix in a polite, atomic status region. Hide both decorative arrows from assistive technology. Separate image descriptions would announce two opposing directions on every change.
5. **Reserve space for fixed controls.** Account for the hand and turn label on mobile, and the chat input above them on desktop. Keep the card piles at their existing dimensions. On short screens, tighten opponent spacing, reduce avatar size, and put the desktop room title and code side by side. Keep names, scores, position badges, and card fans visible.
6. **Keep the piles reachable.** Reserve the desktop clearance at the board level, including the 200px previously inside `TableCenter`. Below 720px desktop height, lay out each avatar, name and score, and fan side by side. Allow opponents to wrap and scroll separately from the indicator and piles. If the viewport cannot fit even one row and both piles, the play area can scroll above the fixed controls.

## Risks / Trade-offs

- **Limited vertical space:** Check short mobile and desktop layouts with scores, wrapped opponents, and desktop chat. Test the largest room and verify that every opponent remains reachable.
- **Ambiguous arrow meaning:** The local player is absent from the opponent row. Keep the mapping consistent across clients and verify both directions against numbered turn order, including wraparound.
