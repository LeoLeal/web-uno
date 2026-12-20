# Tasks

## 1. Publish resolved draws and skips

- [x] 1.1 Run the existing engine, gameplay, board and chat tests with Vitest and record the baseline before editing.
- [x] 1.2 Define the typed public outcome and bounded history in the host engine. Exercise real Yjs transactions in tests for voluntary draws, Draw Two, Wild Draw Four, Skip, reversed order and partial deals; assert actual counts, correct participants and no private card data.
- [x] 1.3 Reset history at game and round start and publish opening effects. Test rotating starters, opening Draw Two and Skip, and absence of outcomes for starting hands, rejected actions, hand transfers and Reverse.

## 2. Observe live outcomes

- [x] 2.1 Expose outcomes through the game state hook and consume them once at room level. Test rapid consecutive draws, batched observations, repeated renders, missing fields and history eviction.
- [x] 2.2 Handle synchronization, pause, resume, round transitions and unmount. Test that live opening effects are delivered once and restored snapshots never replay feedback.

## 3. Show draw and skip feedback

- [x] 3.1 Connect measured deck, hand and avatar anchors to a pointer-transparent card-back layer. Test both viewer perspectives with mocked element bounds and confirm opponent flights never expose card faces.
- [x] 3.2 Schedule one flight per actual card, starting played penalties at discard landing. Use fake timers to verify counts from zero through four, 400 ms flights, 60 ms intervals and independent overlapping batches.
- [x] 3.3 Reveal incoming local faces on arrival and handle reduced motion, missing anchors, interrupted animations and early turn changes. Test that no card remains hidden or blocked when the player can act.
- [x] 3.4 Add the local `SKIPPED` label and accessible outcome announcement. Test eligible causes, voluntary draws, Reverse, repeated skips, timeout cleanup and immediate `Your Turn!` precedence.

## 4. Send penalty reactions

- [x] 4.1 Route each new penalty to the existing room chat sender. Test 😈 for the initiator, 😭 for the recipient, recipient-only opening penalties and no sends for observers, voluntary draws, Skip or Reverse.
- [x] 4.2 Test duplicate observations, unavailable chat and reconnects. Confirm no retries, no self balloons, preserved drafts and drawer state, normal expiry and mute handling, and uninterrupted board feedback.

## 5. Verify the complete experience

- [x] 5.1 Check three-player and four-player sessions on desktop and mobile. Verify the four-card trail ends at the correct hand or avatar, the correct players see each reaction, and the next player can act during the animation.
- [x] 5.2 After implementation, run `npm run dev` and confirm both the game and signaling server are ready. Open four isolated Google Chrome windows with distinct random player names. Create a room in one window, join it from the other three, and verify all four show the same room and roster.
- [x] 5.3 Start simultaneous video recordings of all four game tabs before starting play. Play valid turns across as many hands as needed until a player plays Draw Two or Wild Draw Four and the penalty takes effect. Keep recording through the full trail, reactions, `SKIPPED` label and next player's turn.
- [x] 5.4 Review all four perspectives. Confirm one staggered face-down flight per card drawn, ending at the recipient's hand on their screen and their avatar on the other three. Verify only the recipient sees `SKIPPED`, the initiator sees only 😭, the recipient sees only 😈, and both observers see both reactions above the correct players.
- [x] 5.5 Save four separate videos labeled by player name. Confirm each plays back through the penalty and provide the file paths, player roles and penalty timestamps for review.
- [x] 5.6 Run `npm run lint`, `npx tsc --noEmit`, `npm run test` and `npm run build`; compare results with the baseline and resolve regressions.
