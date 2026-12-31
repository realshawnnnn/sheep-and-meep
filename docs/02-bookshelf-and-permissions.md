# Bookshelf and permissions

## Goal

Open on a closed Sheep & Meep hardcover with a cover photo slot. Tap a book to open its full-screen placeholder and use Close to return to the shelf. Create a book with a title, optional photo and collaborator choice.

## Decision / Trade-off

Expo Router owns the shelf and book routes. The shelf reads the current Supabase session and the books visible under row-level security. With no session or configuration, the shelf keeps books and requests in memory. The starter is a local book shown until the account has books. A selected photo stays on the device for the session. Existing remote covers use `cover_url`.

The schema has no account directory. Shared creation takes the other account's Auth UUID. The app inserts a solo book first, then adds the collaborator so the database trigger marks it shared. If the second write fails, the app reports that sharing is unconfirmed and reloads the shelf.

## Edge Cases Handled

- Blank titles and invalid or self-referencing collaborator IDs block creation. Canceling the photo picker preserves the current selection.
- A solo creator must confirm deletion. The delete query also checks ownership and solo status.
- A positive vote shows **Deletion requested**. The requester can cancel with a null vote. The other member can decline with false, clearing the request and keeping the book, or approve with true. Only the RPC can complete shared deletion.
- The shelf refreshes on focus, after mutations and on pull-down. Failed reads disable remote writes until retry. Local requests can be canceled during the session and require a second authenticated account for approval.

## Codex Model Used

Requested model label `gpt-6.2-sol`. The runtime identifies this agent as GPT-6.

## Verification / Proof

- Passed `npx tsc --noEmit`, `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint` and `git diff --check`.
- Expo status reported Expo Go compatibility. The iOS smoke run bundled successfully and failed at simulator boot because Windows lacks `xcrun simctl`. No screenshot or device interaction was verified.
- Hosted Supabase access, two-account voting, offline behavior and photo selection remain untested at runtime.

## Next / v2 Debt

Verify the flow on iOS with both provisioned accounts. Connect cover uploads to the media pipeline and persist the resulting URL. Add durable local storage and recovery for incomplete collaborator assignment. The full-screen view awaits the page canvas.
