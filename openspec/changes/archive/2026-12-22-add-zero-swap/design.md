# Design

## Context

See [proposal.md](proposal.md) for motivation. The settings model, lobby summary and board icon already know `zeroSwap`. The registry currently disables its toggle. The host processes number cards in `useGameEngine`. Seven Swap already has a bounded history, host-confirmed recovery and a reaction hook, but every entry currently describes one pair. `PlayerHand` hides `SKIPPED` during the local turn.

## Goals / Non-Goals

**Goals:** Keep ordinary play on its existing path, preserve card identity, and derive both kinds of feedback from the same confirmed transfer.

**Non-Goals:** New action types, a target picker for zeros, changes to deck or scoring rules, card-flight animations, persistent chat, or a new recovery protocol.

## Decisions

### 1. Gate the effect on the saved boolean

Read `zeroSwap` with strict equality to `true` in `useGameSettings`, as for Seven Swap. Pass it from `app/room/page.tsx` to the engine and reaction hook, defaulting to false. Register it in `IMPLEMENTED_RULES` once supported and update the shared tooltip. Existing summary, board and modal components already use the setting.

Keep the ordinary `PLAY_CARD` submission. A separate client request to rotate could leave a zero discarded while hands are still waiting to move. Only the host determines recipients. An irrelevant `swapTargetId` cannot change them.

### 2. Prepare all transfers before writing

After ordinary validation, prepare a rotation only for an enabled `'0'` with more than one card before play. Opening cards and the existing final-card win path bypass it. Read the current `turnOrder`, `direction`, `lockedPlayers`, orphan list, connection status and dealt hands. Verify distinct participating seats, actor membership, a complete connected roster and nonempty hands. Reject invalid rotations by clearing only the action. Yjs transactions group observations but cannot roll back earlier writes.

Use an immutable snapshot with the selected card removed by ID from the actor's hand. For each giver compute the destination with the existing `nextSeat`. Reading and writing one seat at a time could overwrite a hand before it moves.

```text
Clockwise     Alice         Bob       Carol
Before        [0, A, B]     [C]       [D, E, F]
After         [D, E, F]     [A, B]    [C]
Discard       0             Next      Bob
```

Write final hands and counts from the same plan in the play transaction alongside the discard, `lastPlayedBy`, outcome, cleared action and normal next turn. Avoid an intermediate actor-only update. Ordinary matching, pending draw validation and the existing Seven Swap path remain independent.

### 3. Extend the shared swap history

Keep legacy `{ id, initiator, target }` entries for sevens. Add a distinct rotation variant with `kind: 'zero'`, a unique `id`, `initiator` and a list of `{ giverId, recipientId, recipientName }` transfers. Capture names from the locked roster at play time. A later reversal or seat replacement can make reconstruction from the current board incorrect. Omit cards and message text. Validate the variant, IDs, names and complete one-to-one cycle when reading, discarding malformed entries.

Use the existing history limit and round reset. `useGameState`, `useRoom` and `drawRecovery` can share the union and existing `lastSwapId` marker. One entry per play keeps the whole cycle together even at the history limit. A separate history would require another recovery marker. Counts cannot distinguish equal-size transfers.

### 4. Produce both outputs from a single live event

Extend `useSwapReactions` to recognize fresh IDs before applying the corresponding rule and participant checks. Preserve the existing room, sync, pause and restored-history safeguards. A confirmation covers only events through its marker; a subsequent live event in the same batch still counts. Consume every observed event even when sending fails. Preserve the two `🔄` reactions for a seven.

For a rotation, find the local giver by ID. Format `🫴➡️${recipientName}` once, expose that text and event ID for the local label, then attempt `sendMessage` directly under the local identity. The arrow expresses giving; direction determines the recipient. Waiting for a chat echo would lose the cue when chat is unavailable. Keep each live send independent so one failure does not suppress later messages.

### 5. Reuse the presentation of SKIPPED

Pass the local cue through `GameBoard` to `PlayerHand`. Share `FEEDBACK_MS` (2 seconds), the pill styling and fade animation. Keep the cue separate from draw and skip outcomes so it never implies a lost turn. Include a plain-language announcement such as “You passed your hand to Bob” in the board's `Card actions` status region.

Use the usual label position when idle. Stack the transfer above `Your Turn!` when active, reserving enough room for desktop chat and narrow screens. Keep controls interactive and preserve name casing. If a genuine skip overlaps a transfer, keep both readable. Restart the timer by event ID for a newer rotation, including identical text; clear stale cues and timers on pause, room change, resync, round end or unmount.

## Risks / Trade-offs

- **Rapid rotations** → Send once for each fresh event. The newest local destination supersedes the older one so a stale timer cannot hide it.
- **Mixed client versions** → Older clients can miss rotation feedback. Keep legacy seven entries readable and enable Zero Swap only in updated rooms.
- **Long names and simultaneous cues** → Check wrapping and clearance at mobile and desktop sizes with the longest supported names, the turn cue and chat visible.

## Migration Plan

Deploy the updated client together for host and guests. Existing rooms with no flag or history retain ordinary play. No stored data migration is needed. For rollback, disable the rule before new games and let active enabled games finish before reverting clients.
