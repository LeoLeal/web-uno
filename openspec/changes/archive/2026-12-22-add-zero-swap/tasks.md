# Tasks

## 1. Settings and swap history

- [x] 1.1 Run `npx vitest run hooks/useGameSettings.test.ts lib/game/swapOutcomes.test.ts hooks/useGameEngine.swap.test.ts hooks/useSwapReactions.test.ts app/room/page.swap.test.tsx` and record any pre-existing failures before editing.
- [x] 1.2 Read `zeroSwap` as enabled only for boolean `true` in `useGameSettings`. Add hook tests for missing, false, malformed, saved and reset values.
- [x] 1.3 Extend `lib/game/swapOutcomes.ts` with the rotation variant from [design.md](design.md). Verify mixed legacy and rotation entries, bounded history, unique IDs, malformed cycle rejection and absence of card data in unit tests.
- [x] 1.4 Carry both variants through game state and host-confirmed recovery. Add `useRoom` tests proving historical entries are suppressed and a fresh rotation delivered with a confirmation is preserved.

## 2. Host resolution

- [x] 2.1 Prepare the post-discard rotation from a snapshot using `nextSeat`. Unit-test clockwise and counterclockwise wraparound, two players, equal counts, unequal counts and conservation of card IDs.
- [x] 2.2 Pass the saved setting from the room page to `useGameEngine` and validate before writing. Test that invalid turns, ownership, matches, pending penalties, disconnected or duplicate seats and missing, empty or orphaned hands clear only the action. Verify the updated order after replacement or removal.
- [x] 2.3 Apply the rotation in the existing play transaction. Observe a second document in engine tests to verify the final hands, counts, discard, `lastPlayedBy`, next turn, single outcome and cleared action together. Check that the deck, direction and scores stay intact and an irrelevant target has no effect.
- [x] 2.4 Test ordinary play with the flag false and absent, Force Play and Seven Swap together, opening zeros, new-round history reset and final zeros in single-round, finite and endless games. Assert that no rotation is recorded outside an enabled non-final play.

## 3. Chat and local feedback

- [x] 3.1 Extend `useSwapReactions` to route each fresh event by rule, format the local giver's message once and expose the same text for the board. Test exact sender and recipient names in both directions, silent bystanders, independent Seven Swap reactions and no sends for disabled rules.
- [x] 3.2 Test duplicate and batched events, room changes, pause, resume, reconnect and failed sends. Verify the local cue survives chat failure and no historical message or label reappears.
- [x] 3.3 Pass the cue through `GameBoard` to `PlayerHand` and reuse the `SKIPPED` styling and fade. Use timed component tests to verify two-second expiry, replacement by a newer event, cleanup, accessible feedback, continued card interaction and simultaneous visibility with `Your Turn!`.
- [x] 3.4 Register `zeroSwap` in `IMPLEMENTED_RULES` and update the shared help text. Verify with modal, lobby and board tests that the toggle works independently, explains the final-zero exception and shows `0-Swap` and the rule icon only when enabled.

## 4. Integration and regression checks

- [x] 4.1 Extend the room integration tests for a host and two guests. For host and guest plays, verify a single ordinary play submission, synchronized hands, card fans and UNO indicators, one message per giver, matching local text, opponent-only balloons, normal expiry and no false draw or skip feedback.
- [x] 4.2 Repeat the room flow with Zero Swap disabled and absent. Verify ordinary zero behavior, unchanged Seven Swap and draw penalties, and no transfer labels or messages. With the rule enabled verify rejected, opening and winning zeros stay silent and chat drafts, focus, mute and drawer state survive a rotation.
- [x] 4.3 Check desktop and narrow mobile layouts with long names, overlapping turn or skip cues and rapid rotations. Verify chat and controls remain visible and usable throughout the fade.
- [x] 4.4 Run `npm run lint`, `npx tsc --noEmit`, `npm run test` and `npm run build`. Resolve regressions and record results against the baseline.

## Verification results

- Baseline: 65 tests passed across the five selected files. Final suite: 777 tests passed across 61 files, including the baseline cases and three-client tests using synchronized Yjs documents and mocked chat transport.
- A regression test confirms that a one-card hand received 700 ms into a draw penalty is immediately visible and subsequent draws still animate normally.
- Chromium board checks at 320×568, 375×812, 1280×720 and 1440×960 covered long names, rapid rotations, overlapping turn or skip feedback, draft preservation and playing a card during feedback.
- Lint, TypeScript, strict OpenSpec validation and the production build passed. Vite warned that the minified JavaScript chunk was 597.58 kB, above its 500 kB threshold.
