# Tasks

## 1. Room invitation button

- [x] 1.1 Run `npx vitest run app/room/page.test.tsx` before editing and record any existing failures.
- [x] 1.2 Replace the clickable room code in `app/room/page.tsx` with a styled button. In `app/room/page.test.tsx`, verify its formatted room ID and share/copy hint for supported, missing, and unsupported Web Share payloads.
- [x] 1.3 Trigger native sharing directly from the button. Test pointer and keyboard activation with and without `canShare`, asserting the exact title, invitation text, full current URL, and zero clipboard writes on success.
- [x] 1.4 Preserve URL-only copying when `share` is absent or `canShare` returns false. Mock both cases and assert a single clipboard write with `window.location.href` and no share request.

## 2. Cancellation and recovery

- [x] 2.1 Handle share rejections. Test that `AbortError` causes no copy or error message and that other failures trigger one URL-only copy attempt.
- [x] 2.2 Show accessible manual copy guidance if clipboard access is missing or rejected. Test both cases and verify a subsequent successful activation clears the guidance.

## 3. Integration checks

- [x] 3.1 Verify `npm run lint`, `npx tsc --noEmit`, and `npm run test` pass.
- [ ] 3.2 On a supported browser in a secure context, verify the lobby and mobile gameplay drawer open the native sheet and cancellation leaves the clipboard intact. Verify the desktop gameplay header copies the room URL in a browser without Web Share.
