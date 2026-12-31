# Deployment and retro

## Goal

Prepare the two-user iOS app for a production TestFlight build from Windows. The outstanding release configuration is the Apple bundle identifier. The EAS project ID is present, but the repository does not identify the Apple App ID to use.

## Decision / Trade-off

- Use Expo Build and Expo Submit in the cloud so the release operator can work without a local Mac or Xcode. In `eas.json`, development and preview use internal distribution. Production uses store distribution by default, remote build numbering and automatic increments. The production submit profile uses EAS defaults.
- Before building, set `expo.ios.bundleIdentifier` in `app.json` to the identifier confirmed for the Apple Developer team and App Store Connect record. Confirm access to the linked Expo project, signing credentials and the three public values in the EAS production environment. Then run `npx eas-cli@latest build --platform ios --profile production`. After a successful build, use `npx eas-cli@latest submit --platform ios --profile production` and select that build.
- Each TestFlight build expires 90 days after upload. Plan a replacement build for both testers before expiry. Supabase stores the metadata and R2 stores the media independently of the beta binary. [Apple TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- Keep native `PHLivePhoto` pairing and `PHPhotoLibrary` import/deletion deferred. Redownload currently stages files in the app cache. The verified-upload gate controls the removal action, whose native implementation is still a stub.

## Edge Cases Handled

- **Metro manifest HTTP 500.** Task 5 reported the error and Task 6 reproduced it. The server and bundler readiness probes succeeded, but the iOS manifest request returned `{"error":"UnexpectedServerError"}` before smoke could discover the entry bundle URL. The independent iOS export succeeded. For the next reproduction, start Metro with `EXPO_DEBUG=1` and capture the first server-side exception for that request. Use that exception to scope a fix and require a successful manifest response with a usable bundle URL before closing the issue.
- **Windows simulator tooling.** The smoke run also failed at device boot because Windows lacks `xcrun simctl`. Resolving the manifest failure alone would still leave device launch and interaction to verify on iOS hardware.
- **Hosted schema drift.** The target's base schema status is unknown. Task 4's verified-upload migration remains pending per Task 5. Compare the target's migration history and schema before applying missing files in order. The verified status and ETag constraint depend on the second migration.
- **Offline or unconfigured app.** The local starter opens with session-only edits. Missing Supabase configuration stops remote uploads. Missing R2 bucket configuration disables relative media reads. Unavailable Live Photo motion falls back to the still.

## Codex Model Used

Codex based on GPT-6. The session did not expose a model variant or reasoning tier.

## Verification / Proof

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
3. Install the same production build on both iPhones. Exercise shared voting, offline starter access, picker/caption limits, canvas gestures, five-second previews and redownload. Verify native paired playback, restore and local asset identity before implementing destructive removal.
