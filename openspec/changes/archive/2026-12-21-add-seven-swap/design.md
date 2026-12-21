# Design

## Context

See [proposal.md](proposal.md) for scope. `useGameSettings` already reads missing `sevenSwap` values as false. The lobby summary and `BoardSettings` already know the rule. `IMPLEMENTED_RULES` omits it, and the current tooltip says a player *may* swap. `GameBoard` submits ordinary number cards immediately. The host already removes a played card by ID, appends it to the discard and checks for victory before applying ordinary effects.

## Goals / Non-Goals

**Goals:** Preserve card identity, keep the choice private until submission, and let peers observe only the complete result. Make chat depend on confirmation without coupling game progress to chat delivery.

**Non-goals:** Zero Swap, changes to card matching or score calculation, automatic selection in two-player games, dedicated swap animations, and version negotiation between clients.

## Decisions

### 1. Use the existing setting and one play action

Register `sevenSwap` when engine and picker support are ready. Use shared help such as “When you play a 7, you must swap your remaining hand with another player. A final 7 wins immediately.” Pass the saved setting from `app/room/page.tsx` to `useGameEngine`, defaulting to false. The board already receives settings.

Add `swapTargetId?: number` to the play variant in `lib/game/cards.ts` and forward it through the board callback and room handler. Share a predicate for whether an otherwise legal card needs a target: explicit `true`, symbol `'7'`, and more than one card before play. Keep `isCardPlayable` unchanged so Force Play and pending penalties use existing matching rules. A separate action after the discard would leave an incomplete turn if the user canceled or disconnected.

### 2. Keep the picker local

Follow `WildColorModal` using the shared `Modal` and an accessible title. Hold the selected card ID locally. List active opponents in seat order using the board's public player data, excluding self, disconnected seats and players outside the game. Use labeled buttons, a scrollable list for small screens and a cancel control. Recheck the hand, turn, legal play and eligibility before submission. Clear the choice on dismissal, pause, loss of turn or invalidation. Never retarget a choice to a replacement occupying the same seat.

Even with one opponent, selecting them confirms the play. Auto-selecting would remove the opportunity to cancel. A final seven bypasses the picker.

### 3. Validate first, discard first within the transaction

In `useGameEngine`, use the host's current hand and settings to determine whether a target is required after normal play validation. Ignore extraneous targets on other plays to preserve existing behavior. For a required exchange, verify an integer client ID distinct from the actor, current membership in the turn order and connected roster, no orphaned seat, and a nonempty dealt hand. Reject invalid actions by clearing only the action. Validate before writing because a Yjs transaction groups observations but does not roll back earlier writes on failure.

For an accepted play, keep the existing discard and win path. The final seven needs no target and reaches normal scoring with all opponent hands intact. For an exchange, use the post-discard hand and the validated target hand captured before either is overwritten:

```text
Before:   A = [7a, 7b, 5]    B = [2]          top = red 3
Discard:  A = [7b, 5]        B = [2]          top = red 7a
Commit:   A = [2]            B = [7b, 5]      top = red 7a
```

Only the committed result is visible to peers. Write both counts from the resulting arrays, retain the actor as `lastPlayedBy`, record the swap, clear the action and advance from the actor via the normal next seat in the same transaction. Reusing the original actor hand would duplicate `7a`. Keep opening-card handling unchanged apart from clearing prior swap history at game and round initialization.

### 4. Publish a distinct event and reuse recovery

Keep a bounded `swapOutcomes` history in shared game state, following the existing draw history pattern. Each validated entry has a unique ID, initiator ID and target ID. A missing history reads as empty. Counts alone cannot identify an equal-size exchange; a single latest event can lose consecutive swaps. The board interprets non-voluntary draw feedback as a skip, so keep swaps out of `drawOutcomes` and its animation queue.

Expose the history through `useGameState`. Extend the existing host confirmation in `lib/game/drawRecovery.ts` and `useRoom` with an optional last swap ID and corresponding restored baseline. Preserve the existing draw marker and request flow. Treat entries through the confirmed marker as historical, allowing later live entries delivered in the same batch. For older confirmations without swap support, baseline the current history. Reset tracking on room change and initial sync; skip replay on resume.

Use a dedicated reaction hook alongside `useDrawFeedback`. For each fresh confirmed swap with the rule on, only the two affected clients call the room's `sendMessage` with 🔄, each under its own identity. Mark events seen even when chat is unavailable. Use the chat transport directly to preserve drafts and drawer state. Sending on picker selection would announce rejected plays.

## Risks / Trade-offs

- **Disconnect between selection and execution** → The host checks the latest roster and game state before committing. A stale selection never transfers an orphaned hand.
- **Changes to reconnect logic affect penalties** → Keep the markers independent and test mixed recovery, including a new event arriving with the confirmation.
- **Mixed client versions** → Older clients cannot submit a mandatory target. Keep the rule off in mixed rooms; the host must reject missing targets when enabled.
- **Ephemeral chat delivery** → Each connected participant attempts delivery once. A failed message never blocks or reverses the exchange.

## Migration Plan

Ship the client changes together. Existing rooms need no data migration. For rollback, disable Seven Swap in the lobby before the next game and allow active enabled games to finish before reverting clients.
