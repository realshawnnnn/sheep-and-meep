# Canvas and gestures

## Goal

Open a bookshelf cover into a full-screen iOS reader. Each vertical swipe advances through the book's ordered pages. Readers can bring a photo or clip forward, view it full-screen, or switch to Edit / Arrange to change the layout.

## Decision / Trade-off

View mode uses a vertical, paging-enabled FlatList. Edit / Arrange replaces that list with the current page. A single-finger pan moves a card and a two-finger twist rotates it. One gesture wins per contact sequence. The card previews its pose during the gesture and saves once on release. Done returns to the same page.

The canvas uses the existing pages and items tables. Local bookshelf books keep typed pages in memory by book ID across reader opens. A transport failure on a remote book switches the open reader to session-only changes and displays their lifetime. Reopening reads the server again. Database rejections surface an error and a rejected layout write restores the previous state. Edit / Arrange supports pinch-resizing and deleting the selected page item.

## Page text and Apple stickers

In Edit / Arrange, tap **Add text** beside the media **+**, enter multiline text or emoji and tap **Save**. The layer starts at the page center. Tap it to select it, then use **Edit text** or the trash icon. Drag with one finger, rotate with two fingers or pinch to resize. Text can grow beyond 2× until its rotated selection reaches the page edges. The usual minimum is 0.6×, with smaller scales allowed when needed to fit long text. Text sits above stickers and media. It bypasses the media overlap limit, the 100-character caption editor and the full-screen viewer.

**Add text** opens a compact editor over the current page and stays available when a box is selected. Each new box has its own position, rotation and scale. The first starts in the center and subsequent boxes are staggered down the page. Use **Edit text** beside the trash icon to change the selected box. In Arrange mode, the touch area extends around short text. Twist and spread two fingers to rotate and resize text in one gesture.

The text editor previews the selected color and font against the current page tint as you type. Expand **Text color** for the same hue, saturation, lightness and six-digit hex controls as book covers. Incomplete or invalid hex entries leave the last valid color in place. Each box uses its own settings. The reader loads 16 bundled Google Fonts at regular weight alongside the iOS system default, Avenir Next, Georgia, Snell Roundhand and Courier New.

Text, font, color, percentage-based position, rotation and scale live in memory by book and page. Reopening a book in the same JavaScript session retains text. Reloading or restarting clears it, including on shared books. Collaborators cannot see each other's text layers.

Text fields preserve Unicode emoji sequences, including skin tones, flags and joined emoji. The app ignores non-string input and strips the U+FFFC attachment marker. An attachment-only value keeps the previous text. Apple stickers and Memoji delivered as images require native attachment handling. The app accepts plain text from the system keyboard and has no direct Apple sticker drawer integration.

**TestFlight verification pending** — On iPhone, try the system emoji keyboard and sticker drawer in page text, captions and titles. Check whether iOS offers the drawer and how it delivers stickers. Verify that unsupported attachments leave the editor usable and that multiline emoji fit inside the selection at both pinch limits and after rotation.

## DIY stickers

The reader no longer opens the sticker tray. Existing page stickers remain editable in Edit / Arrange. The standalone tray's **Create sticker** action imports a PNG or WebP from Files or picks a photo. The checkerboard shows transparency. Erase and Restore paint a mask with three brush sizes. Restore reveals the source pixels, including their original alpha. The editor limits the longest edge to 1024 pixels and saves a transparent PNG to the shared tray.

The tray and placements live in memory for the JavaScript session. Each placement has its own pose, keyed by book and page or by book cover. Reopening a book in the same session retains its stickers. Restarting the app clears them. Sticker creation and placement use local state even for remote books.

New and moved stickers sit above media and earlier stickers. Drag, rotate and pinch use the existing competing gestures and the 0.6–2.0 scale range. The 45% overlap cap applies only to pairs of media cards. In Edit / Arrange, tap a sticker to select it for removal. In View mode, a sticker tap leaves the viewer closed. Stickers bypass the caption and upload flows.

The cover reserves the full title region, including wrapped lines. The measured square photo area below it defines the sticker bounds. During each gesture and on release, the canvas clamps the rotated sticker’s axis-aligned bounding box inside that area. The layer also clips at the photo edges.

**Remove Background** calls `extractSubject(uri)` on demand for a photo or imported file. During extraction the editor disables the brushes, save and back controls. A successful cutout applies its alpha to the existing mask, preserving earlier erasures. Restore still paints from the original image. A failed extraction leaves the image and brush edits intact and offers manual editing.

The optional `StickerVision` Expo module lives in `modules/sticker-vision/ios/StickerVisionModule.swift`. It requires iOS 17 or later and uses Vision on device to extract all foreground subjects. It writes a full-frame transparent PNG to the app cache, aligned with the source pixels. The editor reads its alpha at the 1024-pixel limit and removes the temporary file after decoding. If the module is missing, the OS is unsupported or extraction fails, the editor offers Erase and Restore.

The plugin at `modules/sticker-vision/app.plugin.js` sets the minimum `ios.deploymentTarget` to 17.0 during Expo prebuild. Expo applies it to the app target and Podfile properties. Including the module requires a new EAS iOS build.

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

**StickerVision verification.** TypeScript, Expo typecheck, lint on the changed files and Swift syntax parsing passed. Expo autolinking found the module and prebuild introspection reported iOS 17.0 in the Podfile properties. The iOS bundle built on Windows. Simulator launch requires `xcrun simctl`. Native compilation and device behavior remain unverified. Project-wide lint reported four errors in `Bookshelf.tsx`.

**TestFlight verification pending.** On an iPhone running iOS 17 or later, try Remove Background on a rotated photo and a transparent PNG. Check alignment, earlier erasures and Restore against the original pixels. Save a sticker from a large photo and check that its longest edge is 1024 pixels. Try an image with no foreground subject and verify that the manual brushes retain prior edits.

Earlier sticker checks passed with `npx tsc --noEmit` and 1,512 Node geometry cases covering square and tall viewports, seven rotations, three scales and nine starting positions.

- Passed TypeScript with `npx tsc --noEmit` and `npx @expo/agent-cli typecheck`. Expo lint also passed.
- A Node check exercised the production geometry functions across four viewport sizes, six rotations and three center positions. All 288 corner-in-bounds checks and eight identical/disjoint overlap checks passed.
- `npx @expo/agent-cli smoke --ios` built the iOS bundle. Simulator boot failed on Windows because `xcrun simctl` was unavailable. No app launch, gesture playback, screenshot or TestFlight run was verified.
- Hosted Supabase reads and writes, competing collaborators, network interruption, and device media playback were not exercised.

## Next / v2 Debt

Verify swipe-to-arrange transitions, snap-back, two-tap promotion and video playback on an iPhone with populated pages. Tune the overlap threshold from those results. Test concurrent edits against hosted Supabase. Durable offline reconciliation and native Live Photo pairing remain deferred.
