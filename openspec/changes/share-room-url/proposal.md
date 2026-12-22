# Proposal

## Why

Inviting a player currently requires copying the room URL, opening another app, and pasting the link. Browsers with Web Share can send the link and a short invitation directly to an app the player chooses.

## What Changes

- Make the room code a keyboard-accessible button with a hint that says whether it will share or copy the URL.
- Open the native share sheet with the title “P2P Uno”, the message “Join my Uno game!”, and the current room URL when supported.
- Copy only the URL when sharing is unavailable or fails. Leave the clipboard untouched when the player cancels.
- If copying is unavailable or blocked, tell the player how to copy the link manually.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lobby-management`: Update Lobby Header Display to cover sharing, the clipboard fallback, and the corresponding hints wherever the room header appears.

## Impact

The shared header in `app/room/page.tsx` serves the lobby, desktop gameplay, and the mobile gameplay drawer. Room page tests in `app/room/page.test.tsx` will cover the browser API interactions. Room URLs, peer discovery, and dependencies remain unchanged.
