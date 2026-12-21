# Tasks

## 1. Play action and swap outcomes

- [x] 1.1 Run the existing engine, gameplay, board, settings, chat and recovery tests before editing. Record the baseline results so new failures can be distinguished.
- [x] 1.2 Extend `PlayerAction` in `lib/game/cards.ts` with `swapTargetId` on plays and share the mandatory-choice predicate. Unit-test enabled, false and absent settings, final cards, other symbols and unchanged matching during pending penalties.
- [x] 1.3 Define a bounded swap history and expose it through `useGameState`. Test missing and malformed entries, distinct IDs for consecutive swaps, history limits and omission of card data.

## 2. Host validation and exchange

- [x] 2.1 Pass the saved rule from `app/room/page.tsx` to `useGameEngine` with a false default. Validate mandatory targets before writes. Test missing, malformed, self, inactive, disconnected, replaced and missing or empty hand targets; verify only the rejected action is cleared.
- [x] 2.2 Apply the exchange after discard and the win check in the existing play transaction. Observe a peer update in tests and assert card ID conservation with duplicate sevens, correct final hands and counts, discard color and provenance, one swap outcome, no draw outcome, unchanged deck and normal next seat in both directions.
- [x] 2.3 Clear swap history on game and round initialization. Test opening sevens and final sevens across single-round, threshold and endless scoring, verifying no swap, no reaction event and correct starter or winning turn.
- [x] 2.4 Add host regression cases for off and missing settings, irrelevant targets, illegal or out-of-turn plays, unowned cards, Force Play and Draw Stacking. Verify each case preserves the expected ordinary play or rejection.

## 3. Opponent selection

- [x] 3.1 Build the picker with the shared `Modal` and public opponent data. Test accessible labels, keyboard selection, seat order, avatars, names, counts, exclusion of ineligible players and explicit confirmation with one opponent.
- [x] 3.2 Wire `GameBoard` and the room play handler to send one targeted play after selection. Test cancellation via control, backdrop and Escape, stale choices, pause and turn loss. Verify no early submission, no keep-hand action and unchanged wild, final-seven and ordinary play paths.
- [x] 3.3 Exercise the board with synchronized hand updates. Verify both new hands, card fans, UNO indicators and discard animation source, with no draw animation, draw sound or skipped-turn cue caused by swapping.

## 4. Live reactions and recovery

- [x] 4.1 Extend `drawRecovery` and `useRoom` with an independent swap marker and baseline. Test restored history, older confirmations, simultaneous draw recovery and a fresh swap arriving in the confirmation batch.
- [x] 4.2 Connect a swap reaction hook to the room chat sender. Test each participant sends 🔄 once, bystanders remain silent, consecutive swaps remain distinct and repeated observations, initial sync, resume, reconnect and chat failure never replay reactions.
- [x] 4.3 Verify through room tests that canceled, rejected, disabled, opening and winning plays send no swap emoji. Confirm ordinary chat expiry, mute, drafts, focus, mobile drawer state and existing penalty reactions remain intact.

## 5. Enable the rule and verify integration

- [x] 5.1 Register `sevenSwap` in `IMPLEMENTED_RULES` and update the shared help to explain mandatory swapping and final-card victory. Update disabled-toggle and "Coming soon" expectations in `GameSettingsModal.test.tsx`; verify save, reset, missing defaults, lobby summary and matching board help.
- [x] 5.2 Exercise a host and two guests with synchronized documents, including a swap with someone outside the next seat. Verify only the actor chooses, all peers agree on counts and turn, and the bystander sees both reactions. Repeat with the rule disabled and absent to confirm ordinary seven play.
- [x] 5.3 Check a narrow phone and desktop layout with a full roster. Verify all choices and cancellation remain reachable by touch or keyboard and the board is usable after dismissal.
- [x] 5.4 Run `npm run lint`, `npx tsc --noEmit`, `npm run test` and `npm run build`; compare with the baseline and resolve regressions.

Pre-edit baseline: `npm run test` passed all 641 tests in 54 files.

Final checks: lint and TypeScript passed, all 715 tests in 60 files passed, and the production build succeeded. Vite flagged the 594.44 kB minified JavaScript chunk.

Chromium layout check: with ten players, all nine choices, Cancel, reopening the picker and subsequent board play passed at 320×568 (emulated touch) and 1366×768 (keyboard). Desktop Escape, backdrop dismissal and keyboard focus restoration also passed.
