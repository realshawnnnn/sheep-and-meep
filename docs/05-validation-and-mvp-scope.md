# Validation and MVP Scope

## Goal

Create a book from the bookshelf. Give new media an optional caption of up to 100 characters, matching the `items.caption` check in the MVP schema.

## Decision / Trade-off

New books start with no pages. Local edits survive reopening the reader during the session.

In **Edit / Arrange** on a local page, choose **Add media** to select a photo or video, then enter an optional caption. The picker adds an item to the local page. A video uses its original in the viewer and loops the first five seconds of that file on the canvas when a prepared clip is unavailable. The remote upload function accepts a saved item and prepared files. It validates the caption before starting a transfer. The app still needs a signing callback, prepared assets and a remote upload entry point.

## Edge Cases Handled

- **Empty captions.** Empty and whitespace-only input becomes `null` after validation. Other captions retain their spaces.
- **100 characters.** The counter and client guard count Unicode code points, including spaces, to match PostgreSQL `char_length`. A single emoji such as 😀 counts once. The native field also applies `maxLength={100}`. Check emoji input on iOS because native length limits may count a sequence differently. The upload guard rejects overlong captions on retries.
- **Offline use.** Users can create local books without Supabase. Missing configuration stops remote uploads before writes or transfers. Remote books retain their existing session-only handling on connection failure.
- **Migrations.** Task 5 applied neither `20261231000000_mvp_schema.sql` nor `20261231000001_verified_upload.sql`. Hosted application of the base schema remains unverified. The Task 4 verified-upload migration remains unapplied to the target database. Its status and ETag constraints require that migration.

## Codex Model Used

Codex based on GPT-6. The session did not expose a specific variant or reasoning tier.

## Verification / Proof

- `npx tsc --noEmit`, Expo agent CLI typecheck and lint, and `git diff --check` passed. The cached CLI ran directly after npm returned EACCES and the offline lookup returned ENOTCACHED.
- Node checks passed for null, empty and whitespace captions, preserved spaces, combining marks, and 100 versus 101 ASCII characters, emoji and spaces. With Supabase unconfigured and the R2 module stubbed, checks passed for starter page links and null captions, empty custom books, retained session state, and rejection of overlong or unconfigured uploads.
- `npx expo export --platform ios --output-dir .expo/task5-export` succeeded. The iOS smoke run failed with HTTP 500 for the Metro manifest. Windows lacked `xcrun simctl`. No simulator launch, screenshot, device interaction or TestFlight run was verified.
- No database migrations, hosted Supabase operations, live R2 transfers or Photos operations were tested in Task 5.

## Next / v2 Debt

Confirm the target schema and apply pending migrations. Verify caption boundaries, RLS and verified-upload checks against hosted Supabase. Prepare five-second previews and connect signed uploads. Check the picker, counter and offline behavior on an iPhone. Durable offline storage remains deferred.
