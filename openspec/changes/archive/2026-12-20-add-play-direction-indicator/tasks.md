# Tasks

## 1. Play direction display

- [x] 1.1 Establish the baseline with `npx vitest run components/game/GameBoard.feedback.test.tsx app/room/page.test.tsx` and record any existing failures.
- [x] 1.2 Create a custom gold SVG arrow and `PlayDirectionIndicator` with a required `1 | -1` direction prop. Verify the two mirrored arrows flank the medium-weight cream “PLAY DIRECTION” label and only their opacity transitions over 200ms.
- [x] 1.3 Add an accessible status and component tests. Verify clockwise renders left/right opacity at 33%/100%, counterclockwise renders 100%/33%, and rerendering updates the spoken direction without announcing either arrow separately.

## 2. Board integration

- [x] 2.1 Pass `direction` from `useGameState()` through the room page and `GameBoard`, update test fixtures, and render the indicator between `OpponentRow` and `TableCenter`. Verify the prop chain with `npx tsc --noEmit` and a board placement test.
- [x] 2.2 Add room or board integration tests for a counterclockwise opening or restored round, a Reverse with the same active player, and a turn change without a reversal. Verify each case reflects the shared direction and run the affected suites.
- [x] 2.3 Compact opponents and reserve space for the fixed hand and desktop chat. Check short mobile and desktop viewports with wrapped opponents and scores, verifying every opponent is reachable, 32px arrows below 768px and 40px arrows at or above 768px, a centered single line, and unobstructed piles and hand.

## 3. Regression checks

- [x] 3.1 Run `npm run lint` and `npm run test` and verify the full project passes.
