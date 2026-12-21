# Design

## Context

See `proposal.md` for the reason to distinguish optional and mandatory replies. `useGameSettings` already syncs `drawStacking`. The room passes only `forcePlay` from the house rules to `useGameEngine` and `useGamePlay`. The host currently groups +2 and +4 with Skip, deals immediately and advances two seats. Opening +2 is handled separately in `applyFirstCardEffects` and `resetOutcomes`.

## Goals / Non-Goals

**Goals:** Preserve the default engine path, keep the host and local controls consistent, and give every recipient the same response turn when stacking is optional.

**Non-Goals:** No new timeout, challenge rule, hidden-hand transport, peer version negotiation or general rewrite of scoring, disconnects or action processing.

## Decisions

### 1. Use one shared total and the existing turn

Pass the opt-in flag through `app/room/page.tsx`. Treat an absent flag as false and expose `pendingDrawCount` from `gameState` via `useGameState`, defaulting to zero. Only a positive count with stacking enabled changes play. The top discard alone is ambiguous after a penalty has been paid. Its symbol determines the minimum reply while a stack is live: two successive +2 cards still allow another +2 at a total of four.

Use `currentTurn` for the recipient, `lastPlayedBy` for attribution and the discard for color. Avoid duplicating seat IDs or synchronizing hand eligibility. Pause freezes the total. If removal changes the recipient, apply the same Force Play check to the new recipient when play resumes. A replacement inheriting the same hand keeps the pending turn. Clear the total on termination and initialize it afresh for each game and round, including rotated starts.

### 2. Share validation and keep both actions

Extend the pure playability checks in `lib/game/cards.ts` with optional pending context. With zero pending, run existing matching and Force Play checks unchanged. While pending, check only equal-or-higher draw symbols. Validate the chosen color for every +4. Both `useGamePlay` and the host use this same predicate for card eligibility and Force Play. The host reads current shared state when processing an action, checks ownership and turn, and rejects invalid actions without consuming the penalty.

Keep `PLAY_CARD` and `DRAW_CARD`. The host determines the draw size. Apply this decision table for each nonfinal penalty, including an opening +2:

| Draw Stacking | Force Play | Legal reply | Host behavior | Warning |
| --- | --- | --- | --- | --- |
| Off | Either | Irrelevant | Existing automatic draw and skip | Hidden |
| On | Off | Either | Wait for a manual draw or a legal stack | Shown |
| On | On | Yes | Wait for the player to choose a legal stack; reject draws | Hidden |
| On | On | No | Deal the full total automatically and skip the recipient | Hidden |

When Force Play is off, waiting even without a legal reply avoids revealing the player's options. With both rules on, the host checks the recipient's hand against the latest draw symbol before publishing a response turn. Settle an unavoidable penalty in that same transaction, without a synthetic action, timer or transient turn. The player still chooses their card and any required color when a reply is mandatory.

### 3. Resolve each action in one host transaction

| Event with stacking on | Result |
| --- | --- |
| Opening +2 | Apply the table to the designated starter's dealt hand with a total of two. Record an opening outcome only for an immediate draw. Keep the opening +4 reshuffle. |
| Nonfinal +2 or +4 | Update hand, count, discard, chosen color and provenance. Add the value and apply the table to the next seat in the current direction. |
| Manual or automatic settlement | Deal up to the total, update hand and count, publish one outcome, clear the total and advance one seat from the recipient. |
| Winning +2 or +4 | Include the winning card, deal the total to the next seat, clear it and compute the result in the same transaction. Keep the winner's turn. |

Reuse `dealCards` for reshuffling and shortages. The terminal case has no decision turn, regardless of anyone's hand. The existing win spec requires final draw effects, but `useGameEngine` currently returns before applying them. Isolate settlement before scoring to enabled games. Preserve the observed disabled behavior and leave reconciliation of that pre-existing discrepancy to separate work.

### 4. Separate the pending display from draw feedback

Pass the total through `GameBoard` and `TableCenter` to `DeckPile`. Show a public `+N` and accessible count only while a response is pending. Use existing local hand dimming, deck availability and wild color picker. An automatic settlement goes straight to the resolved feedback, without flashing an intermediate count or announcing a turn for the skipped player.

Publish a single penalty outcome with the last draw card's cause, last player (null for an unanswered opening card), recipient and actual count. `readOutcomes` currently drops counts above four. Bound penalty counts by the deck's maximum draw sum (eight +2 and four +4 cards, 32), while preserving other causes and history limits. Deriving the count from hand changes alone loses partial or batched draws.

For live settlements, feed the existing animation, skipped-turn cue and reactions once. Use the fresh outcome for stacking draw audio: the current count heuristic recognizes only a one-card increase, so prevent duplicate sound for partial draws. Respect mute, reduced motion and recovery baselines. A terminal settlement records the outcome and immediately shows results; retain existing suppression of gameplay effects outside `PLAYING`.

### 5. Show the room's settings throughout play

Use the synchronized settings already read by the room page. In `GameBoard`, place a compact group below `TableCenter` and both pile labels, above the fixed `PlayerHand`. Align both rows to the left edge of the play area:

1. **Basic settings:** Show the starting hand size and score mode side by side as read-only icons with their values.
2. **House rules:** Directly below, show enabled rule buttons side by side in lobby order. Insert the manual-draw warning beside Draw Stacking only when `drawStacking && !forcePlay`. When the list is empty, omit this row and its spacing.

Keep the rows separate on mobile and desktop, clear of the hand, turn cues and chat. Leave the player-number label below the hand. Keep the settings visible regardless of turn or stacking status and show the pending `+N` on the draw pile.

Use the existing Lucide icon library and a typed mapping covering every setting. Proposed visuals:

| Setting | Icon and visible value |
| --- | --- |
| Starting hand size | Fanned cards and the initial count |
| Score mode | Trophy and `Single Round`, point target or `∞` |
| Draw Stacking | Stacked cards with a plus |
| Jump-In | Lightning bolt |
| Zero Swap | Circular arrow around 0 |
| Seven Swap | Two-way arrows with 7 |
| Force Play | Play triangle with an exclamation mark |
| Multiple Card Play | Overlapping cards |

Providing an icon does not enable an unimplemented rule. Use the existing rule labels and `SETTING_DESCRIPTIONS` for both surfaces to avoid divergent explanations. Proposed Draw Stacking text:

> Equal-or-higher stacking: play a +2 or +4 on a +2, and only a +4 on a +4. Each card adds to the penalty passed to the next player. With Force Play enabled, you must stack if you can and automatically draw the total if you can't.

Use a separate triangle warning button labeled “Manual penalty draws” in the house-rule row. Derive its visibility solely from the two settings, independent of other house rules, turn, hand contents and pending total. It is informational and has no setting of its own. Its tooltip reads:

> Automatic penalty draws are disabled. Tap the draw pile to take the full penalty, even if you can't stack.

Use named buttons with a local tooltip following the existing `InfoTooltip` interaction and styling. Keep the bubble above the group and inside the viewport. Show only one tooltip at a time across rules and the warning, support keyboard activation and Escape, and dismiss on repeat activation or outside tap. No tooltip state belongs in the shared document.

## Risks / Trade-offs

- **Large stacks** → `DrawTrail` can take 600 + 400 + 31 × 60 ms, beyond the 2,000 ms feedback lifetime. Compress the stagger for long trails so every dealt card arrives and the local hand is released. Keep ordinary timing unchanged.
- **Hand information** → A forced automatic penalty reveals that no legal reply was available. This is inherent in mandatory stacking. With optional stacking, use identical public turn cues for every hand. The existing shared document still replicates hands to peers.
- **Compatibility** → Test absent and false settings independently, including automatic penalties, opening effects, scoring and Force Play. Older clients lack pending-turn controls; use matching client versions for enabled rooms.

## Migration Plan

Ship the host, board and feedback together, then enable the setting in the implemented rules registry. Existing rooms default to standard play without a data migration. For rollback, finish active stacking games before reverting clients; start fresh rooms with stacking disabled.
