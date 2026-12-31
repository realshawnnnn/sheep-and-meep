# Deployment and retro

## Goal

Prepare the two-user iOS app for a production TestFlight build from Windows. The repository specifies `com.swats.sheepandmeep` and a linked EAS project. Confirm the Apple App ID and signing setup against the intended team before building.

## Decision / Trade-off

- Use Expo Build and Expo Submit in the cloud so the release operator can work without a local Mac or Xcode. In `eas.json`, development and preview use internal distribution. Production uses store distribution by default, remote build numbering and automatic increments. The production submit profile uses EAS defaults.
- Before building, set `expo.ios.bundleIdentifier` in `app.json` to the identifier confirmed for the Apple Developer team and App Store Connect record. Confirm access to the linked Expo project, signing credentials and the three public values in the EAS production environment. Then run `npx eas-cli@latest build --platform ios --profile production`. After a successful build, use `npx eas-cli@latest submit --platform ios --profile production` and select that build.
- Each TestFlight build expires 90 days after upload. Plan a replacement build for both testers before expiry. Supabase stores the metadata and R2 stores the media independently of the beta binary. [Apple TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- Redownload stages files in the app cache. Native `PHLivePhoto` pairing and `PHPhotoLibrary` import remain deferred. Uploads leave the camera roll untouched.

## Edge Cases Handled

- **Metro manifest HTTP 500.** Task 5 reported the error and Task 6 reproduced it. The server and bundler readiness probes succeeded, but the iOS manifest request returned `{"error":"UnexpectedServerError"}` before smoke could discover the entry bundle URL. The independent iOS export succeeded. For the next reproduction, start Metro with `EXPO_DEBUG=1` and capture the first server-side exception for that request. Use that exception to scope a fix and require a successful manifest response with a usable bundle URL before closing the issue.
- **Windows simulator tooling.** The smoke run also failed at device boot because Windows lacks `xcrun simctl`. Resolving the manifest failure alone would still leave device launch and interaction to verify on iOS hardware.
- **Hosted schema drift.** The target's base schema status is unknown. Task 4's verified-upload migration remains pending per Task 5. Compare the target's migration history and schema before applying missing files in order. The verified status and ETag constraint depend on the second migration.
- **Offline or unconfigured app.** Local books use session-only edits. Missing Supabase configuration stops remote uploads. Missing R2 bucket configuration disables relative media reads. Unavailable Live Photo motion falls back to the still.

## Codex Model Used

Codex based on GPT-6. The session did not expose a model variant or reasoning tier.

## Verification / Proof

**Pre-TestFlight audit on `feat/task-6-triage-retro`**

- `npx tsc --noEmit`, Expo agent CLI typecheck and lint, and `git diff --check` passed. Both raw JSON and resolved Expo public config matched `platforms: ["ios"]`, `scheme: "sheepandmeep"` and `ios.bundleIdentifier: "com.swats.sheepandmeep"`. Updated the photo permission copy to include video covers and removed a duplicated generated ignore block.
- Client references and local environment variable names matched the three documented public variables. No public signing-key, service-role or secret references were found. The local `.env` is ignored. EAS production values and Apple credentials remain unverified.
- Source review confirmed Edit Shelves, the All Books filter, Assign to shelf, separate cover title and media areas, a safe-area submit footer, and the dark viewer's top-left close control and bottom caption and actions. The upload flow contains no Photos deletion prompt or action. Shared deletion still uses `set_delete_vote`. No migration or policy changed.
- A Node harness with mocked player, FileSystem and HTTP passed 16 status/ETag combinations, five PUT/HEAD cases, three playback modes with listener cleanup, inactive cover rendering and four download cases. The cover loop seeks at ten seconds, the canvas at five, and the full viewer has no preview cutoff. The bookshelf gates player mounting on route focus and both scroll axes.
- The iOS bundle passed. `smoke --ios` stopped at simulator boot because Windows lacks `xcrun simctl`. No EAS build, submission, device run, screenshot, hosted Auth, voting or live R2 verification was performed.
- The app reads an existing Supabase session and has no sign-in screen. A fresh install without a session uses local books. The page media picker adds items only to local books. Initial remote upload still needs a saved item, prepared files and a trusted signing callback. Retry alone cannot start a new upload.
- The working tree includes untracked app sources and the StickerVision module. Include these in the build source. `git diff --stat` covers tracked files only.

**Executed on `feat/task-6-triage-retro`**

- Reviewed `app.json`, `eas.json`, package scripts and the Router entry point. `npx expo config --type public --json` resolved Expo SDK 58 with only `ios` in `platforms`. The app uses the default Expo Metro configuration and has no web routes or fallback. The iOS picker plugin declares photo-library access.
- Reviewed the tracked build config, client environment reads and blank `.env.example`. The client references only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` and `EXPO_PUBLIC_R2_BUCKET_URL`. No hardcoded credentials were found in those files. R2 signing credentials and Supabase service-role keys belong on a trusted server. Local `.env` is ignored.
- `npx tsc --noEmit` passed. Expo agent CLI `typecheck` reported no type errors and `lint` exited 0. The installed npm-cache copy of the CLI ran those checks after offline npx lookup returned `ENOTCACHED`.
- `npx expo export --platform ios --output-dir .expo/task6-export` bundled the Router entry (1,730 modules). Expo agent CLI `smoke --ios` exited 1. Device launch, runtime checks and screenshot capture were skipped.

**Unverified outside the local checkout**

No EAS build or submission ran in Task 6. Apple signing, provisioning, TestFlight processing and installation on either iPhone remain unverified. Task 6 made no hosted Supabase changes and ran no live Auth, RLS, R2 transfer, ETag or Photos tests.

## Next / v2 Debt

1. Confirm the intended Supabase project and reconcile the [MVP schema](../supabase/migrations/20261231000000_mvp_schema.sql) before rolling out the [verified-upload migration](../supabase/migrations/20261231000001_verified_upload.sql). With two real Auth sessions, verify solo isolation, shared access, concurrent delete votes and rejection of invalid verified rows.
2. Connect the trusted signing callback and prepared media. Against live R2, compare PUT and HEAD ETags and byte lengths for each required object, check failure/retry behavior and redownload the original and paired clip.
3. Install the same production build on both iPhones. Verify two distinct authenticated sessions, solo access, and shared request, cancellation, decline and mutual approval. Check the cover title, footer with the keyboard open, viewer with a long caption, video cover switching and scrolling, five-second canvas previews and original downloads. Confirm that uploads leave the library copy intact.
