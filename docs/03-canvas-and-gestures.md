# Canvas and gestures

## Goal

Open a bookshelf cover into a full-screen iOS reader. Each vertical swipe advances through the book's ordered pages. Readers can bring a photo or clip forward, view it full-screen, or switch to Edit / Arrange to change the layout.

## Decision / Trade-off

View mode uses a vertical, paging-enabled FlatList. Edit / Arrange replaces that list with the current page. A single-finger pan moves a card and a two-finger twist rotates it. One gesture wins per contact sequence. The card previews its pose during the gesture and saves once on release. Done returns to the same page.

The canvas uses the existing pages and items tables. Local bookshelf books keep typed pages in memory by book ID across reader opens. A transport failure on a remote book switches the open reader to session-only changes and displays their lifetime. Reopening reads the server again. Database rejections surface an error and a rejected layout write restores the previous state.

## Edge Cases Handled

- **Gesture contention.** Arrange mode has no scrolling parent. The reader disables the route's interactive back gesture, and Close returns to the shelf. Starting a page swipe clears the selected card.
- **Percentage framing.** The card center uses the stored 0-100 x_pct and y_pct coordinates relative to the measured page between the controls. Card size scales with the shorter page dimension. The rotated extents constrain the center on render and release so that the corners fit at the edges.
- **Overlap cap.** On release, the canvas compares each pair's rotated, axis-aligned bounding boxes. An intersection above 45% of the smaller box snaps the card back, except when the move reduces an existing over-limit overlap. This approximation can reject a move where the visible corners miss each other.
- **Two-tap z-index.** The first tap promotes the card above the current maximum and outlines it, including when it was already on top. A second tap on that card opens the full-screen viewer. Tapping another card selects that card instead. Swiping, switching modes, or opening the viewer clears the selection.
- **Empty books and pages.** An empty book offers Add page. In Arrange mode the same action appends after the highest stored page_index and selects the new page. Existing blank pages remain swipeable. The UI guards against duplicate submissions while a write is pending.
- **Media availability.** The canvas uses preview assets. A video preview plays muted on the active page if its duration is at most five seconds. Longer preview assets stay paused. The viewer uses the original URL when present, with playback controls for video. Missing media has a visible placeholder. Live Photos use a still until paired-resource playback is available.

## Codex Model Used

Codex based on GPT-6. The session did not expose a more specific model identifier or reasoning tier.

## Verification / Proof

- Passed TypeScript with `npx tsc --noEmit` and `npx @expo/agent-cli typecheck`. Expo lint also passed.
- A Node check exercised the production geometry functions across four viewport sizes, six rotations and three center positions. All 288 corner-in-bounds checks and eight identical/disjoint overlap checks passed.
- `npx @expo/agent-cli smoke --ios` built the iOS bundle. Simulator boot failed on Windows because `xcrun simctl` was unavailable. No app launch, gesture playback, screenshot or TestFlight run was verified.
- Hosted Supabase reads and writes, competing collaborators, network interruption, and device media playback were not exercised.

## Next / v2 Debt

Verify swipe-to-arrange transitions, snap-back, two-tap promotion and video playback on an iPhone with populated pages. Tune the overlap threshold from those results. Test concurrent edits against hosted Supabase. Durable offline reconciliation and native Live Photo pairing remain deferred.
