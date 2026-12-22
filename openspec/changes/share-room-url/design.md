# Design

## Context

`app/room/page.tsx` renders the same `headerContent` inline and in the mobile gameplay drawer. The room code currently uses a clickable `div` that writes `window.location.href` directly to the clipboard. Web Share requires a user gesture, and browsers differ in how they report support and cancellation.

## Goals / Non-Goals

**Goals:** Keep the hint and action consistent across header locations. Preserve the user gesture for browser APIs and handle rejected requests locally.

**Non-Goals:** Changing room routes, adding an invitation service, synchronizing UI state with peers, or adding a separate share menu.

## Decisions

1. **Use one native button in the shared header.** Preserve `formatRoomId(id)` and the existing layout. A button supports keyboard activation without custom key handlers on the current `div`.
2. **Check the actual invitation.** Use the title and text from the [spec delta](specs/lobby-management/spec.md) with `window.location.href`. Use the same capability check for the hint and the handler: require a callable `navigator.share` and, if present, a positive `navigator.canShare` result for that payload. Requiring `canShare` on every browser would exclude some implementations that support `share` alone.
3. **Start sharing directly in the activation handler.** Read the current URL at activation and use that value for either path. Deferring the call to an effect could lose transient user activation. Return on success or an error named `AbortError`. For other failures or unsupported sharing, attempt `navigator.clipboard.writeText` once with the URL alone. A blanket fallback on every rejection could overwrite the clipboard after cancellation.
4. **Handle blocked copies locally.** If the clipboard API is missing or the write fails, show accessible guidance beside the room code to copy the URL from the address bar. Clear stale guidance on the next activation. This keeps recovery available without introducing a global notification system.

## Risks / Trade-offs

- **Ambiguous aborts** → Browsers can report `AbortError` for cancellation or no available targets. Treat both as cancellation to protect the player's clipboard.
- **Permission or activation loss** → A failed share can consume the gesture needed for clipboard access. Manual copy guidance covers this case and insecure contexts where both APIs are absent.
- **Platform-specific rendering** → Receiving apps decide how to display the title, text, and URL. Test the exact payload sent to the browser and verify the native sheet on a supported device.
