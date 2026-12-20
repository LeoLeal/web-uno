# Design

## Context

See `proposal.md` for the player experience. Games require at least three players. `useGameEngine` applies effects and turn changes in one Yjs transaction, so the skipped player never becomes the active player during that update. The existing draw sound detector recognizes a single voluntary draw. In-game chat balloons render only in `OpponentRow`.

## Goals / Non-Goals

**Goals:** Give the board and chat the same authoritative cause and recipient, preserve privacy, and keep effects independent of input, network latency and animation completion.

**Non-Goals:** Manual penalty draws, new turn phases, direction indicators, Reverse feedback, new sounds, initial hand dealing animations, and changes to win detection or scoring.

## Decisions

### 1. Publish resolved outcomes from the host

Add a small, bounded list of recent public outcomes to `gameState` in the same transaction as the corresponding effect. Each record carries a unique event ID, cause (`draw`, `draw2`, `wild-draw4` or `skip`), recipient ID, initiating player ID (absent for opening effects), and number actually dealt. Skip has count zero. Use the recipient determined by the engine in the current direction. Exclude card IDs, faces and chat text.

Record voluntary draws on successful deals and penalties on application, including a skip when the deck runs short. Reset the list on game and round initialization before recording any opening effect. Only the extra cards from an opening Draw Two count. Record no outcome for Reverse, rejected actions or hand replacements. Inferring the effect from counts would confuse replacement hands with draws and miss Skip entirely.

### 2. Consume each live outcome once in the room

Observe at room level before `GameBoard` mounts so a live round start includes its opening effect. Treat the first synchronized snapshot and any resynchronization as a baseline. Consume unseen outcomes in order using their IDs, even when React batches renders. A short window of recent outcomes preserves rapid actions that a single `lastDraw` field could overwrite. Keep local tracking bounded to the retained window and active animations.

Use one room-level consumer for both board effects and chat sends. Mark each outcome consumed before dispatch. On pause, room change, round end or unmount, cancel pending visuals, reveal any hidden cards and clear timers. Baseline existing records on resume. Never wait for peers to finish animations.

### 3. Animate between measured board elements

Expose the deck, hand fan and each avatar circle through element refs keyed by client ID where applicable. Measure their viewport rectangles after layout. Render a fixed, pointer-transparent, decorative layer of `UnoCard` backs, using a shared trajectory for each batch. Element measurements account for the desktop table offset and wrapped opponent rows that fixed coordinates would miss.

Start a voluntary flight immediately. For a played penalty, coordinate the first launch with the existing discard landing; opening effects have no entrance delay. Use **400 ms per flight** and **60 ms between launches** as initial tuning values. A four-card trail starts at 0, 60, 120 and 180 ms and finishes at 580 ms from first launch. Shrink toward the opponent avatar or hand size. Keep all moving surfaces face-down.

Reserve incoming local hand positions and reveal the new faces on arrival using only the local hand. Release pending reveals immediately if the recipient can act again. Keep shared state and input eligibility current throughout. If anchors disappear or layout changes invalidate a flight, finish it immediately. For reduced motion, show the actual positive count briefly at the destination without movement.

### 4. Give the current turn priority

Use the existing `PlayerHand` turn label position for `SKIPPED` on an eligible local outcome. A bold red label fades after about two seconds. Let a new eligible skip restart the timer and a new local turn clear it immediately. Use a polite status announcement for the outcome; individual flying backs are decorative. A blocking dialog would interrupt the next player.

### 5. Let each participant send their own reaction

On a confirmed draw penalty, each participant uses `useChatNetwork`'s existing `sendMessage` once under their own identity. The initiator sends 😈 and the recipient sends 😭. For an opening Draw Two, only the recipient sends a reaction. Dispatch independently of animation callbacks so reduced motion and missing elements cannot suppress chat. Ordinary draws, Skip and Reverse never trigger sends.

Bypass input submission handlers so drafts, focus and the mobile drawer remain untouched. Normal balloon placement, expiry, identity checks and mute behavior apply. Sending both messages from the host would require impersonating another player's identity.

## Risks / Trade-offs

- **Delayed or disconnected peers** → Bound the outcome window and favor current state after reconnection. Chat remains best effort; discard unavailable sends without retries.
- **Rapid turns and overlapping effects** → Track flights by event and card index. Clean up each batch independently and let current-turn controls take priority.
- **Final-card effects** → The current engine returns on a win before applying some effects described by `gameplay-win-condition`. Only report effects actually resolved. Keep that rules discrepancy separate from this change.

## Migration Plan

The new field is additive. Treat missing outcomes as an empty list. Older clients continue to play with existing feedback; full reactions require updated participants. Rollback removes the producer and consumers without any persistent data migration.
