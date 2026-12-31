# Canvas and gestures

## Goal

Open a bookshelf cover into a full-screen iOS reader. Each vertical swipe advances through the book's ordered pages. Readers can bring a photo or clip forward, view it full-screen, or switch to Edit / Arrange to change the layout.

## Decision / Trade-off

View mode uses a vertical, paging-enabled FlatList. Edit / Arrange replaces that list with the current page. A single-finger pan moves a card and a two-finger twist rotates it. One gesture wins per contact sequence. The card previews its pose during the gesture and saves once on release. Done returns to the same page.

The canvas uses the existing pages and items tables. Local bookshelf books keep typed pages in memory by book ID across reader opens. A transport failure on a remote book switches the open reader to session-only changes and displays their lifetime. Reopening reads the server again. Database rejections surface an error and a rejected layout write restores the previous state. Edit / Arrange supports pinch-resizing and deleting the selected page item.

## DIY stickers

In Edit / Arrange, open **Stickers** on a page or an editable bookshelf cover. **Create sticker** imports a PNG or WebP from Files or picks a photo. The checkerboard shows transparency. Erase and Restore paint a mask with three brush sizes. Restore reveals the source pixels, including their original alpha. The editor limits the longest edge to 1024 pixels and saves a transparent PNG to the shared tray.

The tray and placements live in memory for the JavaScript session. Each placement has its own pose, keyed by book and page or by book cover. Reopening a book in the same session retains its stickers. Restarting the app clears them. Sticker creation and placement use local state even for remote books.

New and moved stickers sit above media and earlier stickers. Drag, rotate and pinch use the existing competing gestures and the 0.6–2.0 scale range. The 45% overlap cap applies only to pairs of media cards. In Edit / Arrange, tap a sticker to select it for removal. In View mode, a sticker tap leaves the viewer closed. Stickers bypass the caption and upload flows.

The cover reserves the full title region, including wrapped lines. The measured square photo area below it defines the sticker bounds. During each gesture and on release, the canvas clamps the rotated sticker’s axis-aligned bounding box inside that area. The layer also clips at the photo edges.

**Remove Background** calls `extractSubject(uri)` on demand for a photo or imported file. During extraction the editor disables the brushes, save and back controls. A successful cutout applies its alpha to the existing mask, preserving earlier erasures. Restore still paints from the original image. A failed extraction leaves the image and brush edits intact and offers manual editing.

The TypeScript adapter looks for an optional iOS Expo module named `StickerVision`. This repo currently has no native implementation or server/Edge endpoint. The button therefore shows the manual fallback in the current app. Automatic extraction requires implementing the iOS Vision module and rebuilding with EAS. The module must return a local URI for a transparent PNG aligned with the original image at its full dimensions. No image is sent to a server.

## Edge Cases Handled

- **Gesture contention.** Arrange mode has no scrolling parent. The reader disables the route's interactive back gesture, and Close returns to the shelf. Starting a page swipe clears the selected card.
- **Percentage framing.** The card center uses the stored 0-100 x_pct and y_pct coordinates relative to the measured page between the controls. Card size scales with the shorter page dimension. The rotated extents constrain the center on render and release so that the corners fit at the edges.
- **Overlap cap.** On release, the canvas compares each pair's rotated, axis-aligned bounding boxes. An intersection above 45% of the smaller box snaps the card back, except when the move reduces an existing over-limit overlap. This approximation can reject a move where the visible corners miss each other.
- **Two-tap z-index.** The first tap promotes the card above the current maximum and outlines it, including when it was already on top. A second tap on that card opens the full-screen viewer. Tapping another card selects that card instead. Swiping, switching modes, or opening the viewer clears the selection.
- **Pinch-resize and deletion.** A selected page item can be pinch-resized between the canvas scale bounds. The same frame and overlap checks apply, so a resize that exceeds the overlap cap snaps back. Delete photo removes the selected item and persists remotely or keeps the session fallback when disconnected.
- **Empty books and pages.** An empty book offers Add page. In Arrange mode the same action appends after the highest stored page_index and selects the new page. Existing blank pages remain swipeable. The UI guards against duplicate submissions while a write is pending.
- **Media availability.** The canvas uses preview assets. A video preview plays muted on the active page if its duration is at most five seconds. Longer preview assets stay paused. The viewer uses the original URL when present, with playback controls for video. Missing media has a visible placeholder. Live Photos use a still until paired-resource playback is available.

## Codex Model Used

Codex based on GPT-6. The session did not expose a more specific model identifier or reasoning tier.

## Verification / Proof

Sticker checks passed with `npx tsc --noEmit` and 1,512 Node geometry cases covering square and tall viewports, seven rotations, three scales and nine starting positions. Device and TestFlight sticker behavior remain unverified.

- Passed TypeScript with `npx tsc --noEmit` and `npx @expo/agent-cli typecheck`. Expo lint also passed.
- A Node check exercised the production geometry functions across four viewport sizes, six rotations and three center positions. All 288 corner-in-bounds checks and eight identical/disjoint overlap checks passed.
- `npx @expo/agent-cli smoke --ios` built the iOS bundle. Simulator boot failed on Windows because `xcrun simctl` was unavailable. No app launch, gesture playback, screenshot or TestFlight run was verified.
- Hosted Supabase reads and writes, competing collaborators, network interruption, and device media playback were not exercised.

## Next / v2 Debt

Verify swipe-to-arrange transitions, snap-back, two-tap promotion and video playback on an iPhone with populated pages. Tune the overlap threshold from those results. Test concurrent edits against hosted Supabase. Durable offline reconciliation and native Live Photo pairing remain deferred.
