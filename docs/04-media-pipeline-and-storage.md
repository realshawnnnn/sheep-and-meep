# Media Pipeline and Storage

## Goal

Page through compressed photos and short video clips in Sheep & Meep. Open full-resolution originals on the second tap, play Live Photo motion once per page entry, and protect the iPhone copy until the upload has been verified.

## Decision / Trade-off

- **Two tiers.** The canvas reads `preview_url`. The viewer prefers `original_url` and falls back to the preview. Redownload requires the original. Keeping both tiers costs extra storage but avoids downloading full videos during swipes. The project budget assumes R2's 10 GB free storage allowance and zero egress fees.
- **Live Photo slots.** The preview and original fields hold the compressed and full-resolution stills. The motion object uses the original still key plus `.mov`, such as `day/still.heic.mov`. This convention preserves the existing schema. Paired resources need stable keys or unsigned URLs. A signed still URL alone cannot authorize the companion clip.
- **Upload contract.** `uploadItem` accepts a saved item, prepared local files, distinct immutable object keys and an authorization callback. The callback supplies presigned PUT and HEAD URLs per key. The app persists only the object keys and original ETag. `EXPO_PUBLIC_R2_BUCKET_URL` resolves relative read keys. Direct HTTPS reads, including supplied presigned GET URLs, also work. Signing credentials stay outside the app.
- **Verification.** Each PUT must succeed and return an ETag. HEAD must confirm the same ETag and the local file size. Only after all required objects pass does the client save `verified` and the original ETag together. The migration preserves legacy `uploaded` rows and requires an original and ETag for `verified`.

## Edge Cases Handled

- **Upload gate.** The viewer shows Uploaded, Pending or Failed. Only `verified` with a nonblank `upload_etag` unlocks Remove from iPhone. The native stub performs no deletion. A failed transfer clears the ETag. Retry requests fresh authorization while the original request is available in memory. Missing files or authorization produce an unavailable message.
- **Five-second fallback.** Only active canvas clips with a known duration of at most five seconds autoplay, muted. Longer video previews stay paused. Missing or unusable Live Photo motion falls back to the still. Returning to a page starts a new entry. Opening and closing the viewer on the same page preserves the canvas entry.
- **Cache and offline access.** Expo FileSystem caches downloads by immutable URL path and shares simultaneous downloads. Signed query parameters stay out of filenames. Local URIs bypass R2. Missing bucket configuration disables relative remote reads. Unavailable originals disable redownload or surface an error. Successful redownload stages the original or both paired resources in the app cache.
- **Windows and iOS.** The app uses ordinary image and video playback. Native PHLivePhoto pairing, PHPhotoLibrary import and camera-roll deletion remain gated for v2 pending TestFlight verification.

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
- Verify Live Photo playback and paired export on an iPhone. Before enabling deletion, confirm the remote objects and local asset identity against the current library entry.
