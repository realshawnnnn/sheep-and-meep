# Media Pipeline and Storage

## Goal

Page through compressed photos and short video clips in Sheep & Meep. Open full-resolution originals on the second tap, play Live Photo motion once per page entry, and retain the iPhone copy after upload.

## Decision / Trade-off

- **Two tiers.** The canvas reads `preview_url`. The viewer prefers `original_url` and falls back to the preview. Redownload requires the original. Keeping both tiers costs extra storage but avoids downloading full videos during swipes. The project budget assumes R2's 10 GB free storage allowance and zero egress fees.
- **Live Photo slots.** The preview and original fields hold the compressed and full-resolution stills. The motion object uses the original still key plus `.mov`, such as `day/still.heic.mov`. This convention preserves the existing schema. Paired resources need stable keys or unsigned URLs. A signed still URL alone cannot authorize the companion clip.
- **Upload contract.** `uploadItem` accepts a saved item, prepared local files, distinct immutable object keys and an authorization callback. The callback supplies presigned PUT and HEAD URLs per key. The app persists only the object keys and original ETag. `EXPO_PUBLIC_R2_BUCKET_URL` resolves relative read keys. Direct HTTPS reads, including supplied presigned GET URLs, also work. Signing credentials stay outside the app.
- **Verification.** Each PUT must succeed and return an ETag. HEAD must confirm the same ETag and the local file size. Only after all required objects pass does the client save `verified` and the original ETag together. The migration preserves legacy `uploaded` rows and requires an original and ETag for `verified`.

## Edge Cases Handled

- **Upload status.** The viewer shows Uploaded for legacy `uploaded` rows or `verified` with a nonblank `upload_etag`. A failed transfer clears the ETag. Retry requests fresh authorization while the original request is available in memory. Uploads leave the photo library untouched.
- **Viewer layout.** The dark viewer reserves the top-left corner for Close. Full media and native video controls sit between the header and the caption, status, Retry and Download footer.
- **Video covers.** The editor, shelf cards and reader cover preview play a muted loop of the first ten seconds, or the entire clip if shorter. Visible shelf cards mount an Expo video player. Scrolling a card out of view or leaving the shelf unmounts its player and removes the playback listeners. Cover videos are session-local.
- **Five-second preview.** Active canvas videos loop silently for the first five seconds or the full clip if shorter. The canvas prefers the prepared preview and can use the original when the preview is missing. Live Photo motion plays once per entry only when its known duration is at most five seconds. Missing or unusable motion falls back to the still. Returning to a page starts a new entry. Opening and closing the viewer on the same page preserves the canvas entry.
- **Cache and offline access.** Expo FileSystem caches downloads by immutable URL path and shares simultaneous downloads. Signed query parameters stay out of filenames. Local URIs bypass R2. Missing bucket configuration disables relative remote reads. Unavailable originals disable redownload or surface an error. Successful redownload stages the original or both paired resources in the app cache.
- **Windows and iOS.** The app uses ordinary image and video playback. Native PHLivePhoto pairing and PHPhotoLibrary import remain pending TestFlight verification.

## Codex Model Used

Codex based on GPT-6. The session did not expose a specific model variant or reasoning tier.

## Verification / Proof

- `npx tsc --noEmit`, Expo typecheck and Expo lint passed. The npm registry request for the Expo agent CLI returned EACCES, so the Expo checks used the cached CLI directly.
- A Node harness with mocked FileSystem, HTTP and Supabase passed 16 status and ETag combinations. It also checked local and unconfigured reads, concurrent downloads, offline cache reuse, paired redownload, missing motion, HTTP failure, missing or mismatched ETags, incorrect size and retry.
- The iOS export bundled successfully. The iOS smoke run encountered an HTTP 500 for the Metro manifest. Windows lacks `xcrun simctl`. No simulator launch, screenshot or device playback was verified.
- The migration was not applied. Hosted Supabase writes, real R2 uploads and downloads, TestFlight playback and Photos operations remain unverified.

## Next / v2 Debt

- Apply the migration and supply a trusted signing callback and prepared media to the upload entry point. The current app has no signing service or video trimming pipeline. Verify the first five seconds of each prepared clip against its original.
- Test private reads, expired signatures, partial uploads and retries against R2. Retry currently depends on the original in-memory request.
- Verify Live Photo playback and paired export on an iPhone. Check short and long video covers, scrolling in both directions, and the viewer footer with a long caption.
