# Tasks

## 1. Protect existing gameplay

- [x] 1.1 Run the current engine, gameplay, settings and feedback suites with Vitest before coding. Record baseline results and use discovered `*.test.ts` or `*.test.tsx` filenames for new tests.
- [x] 1.2 Add host action tests with `drawStacking` absent and false. Verify immediate nonfinal +2/+4 deals and skips, opening effects, normal draws, Force Play, Skip, Reverse and existing last-card scoring against the unchanged engine.

## 2. Share rules and pending state

- [x] 2.1 Extend `lib/game/cards.ts` playability and hand checks with optional penalty context. Test both +2 replies, +4 over +4, matching-color +2 over +4 rejection, non-draw exclusions and normal matching after settlement.
- [x] 2.2 Pass `drawStacking` from the room to both game hooks and expose `pendingDrawCount` via `useGameState`. Test absent values, replicated updates, and disabled games ignoring stale totals.
- [x] 2.3 Use the shared rules in `useGamePlay` and host validation. Test both Force Play settings with and without a legal reply, deliberate acceptance, invalid colors, ownership and turn checks. Verify rejected actions clear without changing gameplay.

## 3. Resolve penalties on the host

- [x] 3.1 Initialize pending state and opening outcomes in both game and round setup. For initial and rotated starters facing +2, test a manual response with Force Play off, a required stack with both rules on and a reply, and an automatic deal and skip with both on and no reply. Verify opening attribution, unchanged +4 reshuffle and reset on an ordinary opening.
- [x] 3.2 Accumulate nonfinal +2/+4 plays in `useGameEngine`. Check the next hand against the latest symbol when both rules are on. Test +2, +2, +4 in both directions and two-player wraparound. Verify optional stacking always waits and mandatory stacking waits only for a legal reply.
- [x] 3.3 Extend `lib/game/drawOutcomes.ts` to accept bounded penalty counts up to 32. Test valid large totals, rejected malformed counts and preserved history limits.
- [x] 3.4 Use one settlement path for manual `DRAW_CARD` and unavoidable automatic penalties. Verify automatic settlement in the triggering transaction without a synthetic action or intermediate turn. Test full, reshuffled, partial and empty draws, last-player or opening attribution, actual counts, cleared total, one-seat advance past the recipient and normal play under the last chosen color.
- [x] 3.5 Settle enabled winning draws before scoring in the same transaction. Test a first and a stacked winning draw, final turn retention, no response, single-round results, finite score crossing and endless rounds. Re-run disabled win tests.
- [x] 3.6 Preserve the pending amount through session recovery and clear it on termination. Test pause, replacement, rechecking a changed recipient on resume after removal, insufficient players and reconnect without duplicate draws.

## 4. Present choices and feedback

- [x] 4.1 Pass the public total through `GameBoard`, `TableCenter` and `DeckPile`. Test accessible `+N` updates and removal, a single deck activation, blocked actions, local card dimming and Wild +4 color selection or cancellation.
- [x] 4.2 With Force Play off, compare opponent views for hands with and without legal replies and verify identical turn cues. Verify no penalty feedback while pending and no temporary turn cue or pending count for an automatic settlement.
- [x] 4.3 Handle long trails within the feedback lifetime and use resolved outcomes for stacking audio. Test six and 32 cards, partial one-card draws, zero draws, reduced motion, mute, hand release, one skipped cue, correct reactions and no replay on recovery or game end.
- [x] 4.4 Render distinct read-only icons for starting hand size and score mode in the first row, with enabled house-rule buttons in a second row directly below. Test lobby absence, all starting sizes and score modes, enabled-rule filtering, omission of the empty second row and restoration on reconnect.
- [x] 4.5 Make enabled rule icons accessible buttons with local tooltips using the shared rule names and descriptions. Test click, tap, keyboard activation, switching rules, repeat activation, outside dismissal and Escape. Verify off-turn access and no game action or settings write.
- [x] 4.6 Add a separate tappable warning beside Draw Stacking in the second row. Test all four combinations: visible only with stacking on and Force Play off, regardless of other rules, turn or pending total. Verify the accessible tooltip explains that automatic penalty draws are disabled and players must tap the draw pile even without a legal reply.

## 5. Enable the lobby rule and verify integration

- [x] 5.1 Register Draw Stacking and update its shared description. Assert lobby and board explicitly say “Equal-or-higher stacking”, list the legal replies to +2 and +4, and explain accumulation and Force Play. Check that neither description includes bluffing advice or the separate manual-draw warning. Test the interactive switch, other disabled rules, save, reset, default summary and peer synchronization.
- [x] 5.2 Verify a host and peer can deliberately accept a mixed stack with Force Play off, then must stack or automatically draw with both rules on. Verify original automatic penalties with stacking off. Confirm both boards show the same settings and warning visibility and that opening a tooltip affects only the viewer.
- [x] 5.3 Check desktop and narrow mobile layouts with a large hand and zero, one and multiple enabled rules. Verify the basic settings share one row and any rule buttons share a separate row directly below. Check both rows align with the play area's left edge, below both pile labels and above the hand. Confirm all icons remain reachable, tooltips fit within the viewport and the player number, turn cues and chat remain unobstructed.
- [x] 5.4 Run `npm run lint`, `npx tsc --noEmit`, `npm run test`, `npm run build` and `openspec validate add-draw-stacking --strict`. Compare to baseline and resolve regressions.

Baseline: `npm test -- --reporter=dot` passed all 533 tests in 51 files before implementation.

Final checks: 637 tests passed in 54 files. Lint, TypeScript, production build and strict OpenSpec validation passed. Vite reported a 590.24 kB JavaScript chunk. Integration tests replicated actions between three Yjs documents. Chromium layout checks used a 39-card hand with 0, 1, 2 and 6 enabled rules at 320×568, 375×667, 1280×720, 1366×768 and 1440×900.
