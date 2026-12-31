# Validation and MVP Scope

## Goal

Open the local **Sheep & Meep** starter book with captionless items. Give new media an optional caption of up to 100 characters, matching the `items.caption` check in the MVP schema.

## Decision / Trade-off

The local starter has two ordered pages. The photo fixture uses the bundled app icon. The video fixture has no clip and uses the existing unavailable-media display. Only the starter gets fixtures. Local edits survive reopening the reader during the session.

In **Edit / Arrange**, enter a caption and choose **Add media** to select a photo or video. The picker adds an item to the local page. A video uses its original in the viewer and has no canvas preview until a five-second clip is prepared. The existing remote upload function accepts a saved item and prepared files. It validates the caption before starting a transfer. The app still needs a signing callback and prepared assets for remote uploads.

## Edge Cases Handled

- **Empty captions.** Both fixtures start with `null`. Empty and whitespace-only input becomes `null` after validation. Other captions retain their spaces.
- **100 characters.** The counter and client guard count Unicode code points, including spaces, to match PostgreSQL `char_length`. A single emoji such as 😀 counts once. The field keeps overlong text available for correction and disables Add media until the count returns to 100 or less. The upload guard also rejects overlong captions on retries.
- **Offline use.** The local starter works without Supabase. Missing configuration stops remote uploads before writes or transfers. Remote books retain their existing session-only handling on connection failure.
- **Migrations.** Task 5 applied neither `20261231000000_mvp_schema.sql` nor `20261231000001_verified_upload.sql`. Hosted application of the base schema remains unverified. The Task 4 verified-upload migration remains unapplied to the target database. Its status and ETag constraints require that migration.

## Codex Model Used

Codex based on GPT-6. The session did not expose a specific variant or reasoning tier.

## Verification / Proof

- `npx tsc --noEmit`, Expo agent CLI typecheck and lint, and `git diff --check` passed. The cached CLI ran directly after npm returned EACCES and the offline lookup returned ENOTCACHED.
- Node checks passed for null, empty and whitespace captions, preserved spaces, combining marks, and 100 versus 101 ASCII characters, emoji and spaces. With Supabase unconfigured and the R2 module stubbed, checks passed for starter page links and null captions, empty custom books, retained session state, and rejection of overlong or unconfigured uploads.
- `npx expo export --platform ios --output-dir .expo/task5-export` succeeded. The iOS smoke run failed with HTTP 500 for the Metro manifest. Windows lacked `xcrun simctl`. No simulator launch, screenshot, device interaction or TestFlight run was verified.
- No database migrations, hosted Supabase operations, live R2 transfers or Photos operations were tested in Task 5.

## Next / v2 Debt

Confirm the target schema and apply pending migrations. Verify caption boundaries, RLS and verified-upload checks against hosted Supabase. Supply the actual starter media, prepare five-second previews and connect signed uploads. Check the picker, counter and offline behavior on an iPhone. Durable offline storage remains deferred.
