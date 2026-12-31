# Bookshelf and Permissions

## Goal
Provide the **Sheep & Meep** bookshelf and hardcover cover transition for two fixed users, supporting solo books and shared collaborator books with mutual-delete voting.

## Decision / Trade-off
- **Typography** — The centered bookshelf header stacks italic **Our Favorite** above bold **Books**. The root layout loads Libre Baskerville regular, bold and italic before showing the interface. Book cover titles retain their script lettering and canvas text keeps its chosen font.
- **Library layout** — Named shelves display two columns of cover cards with script titles. When a shelf has multiple card rows, swipe horizontally across that shelf to view the additional rows. The library and reader use a flat, pale background. The reader’s back arrow returns to the library and its pencil toggles Arrange mode.
- **Acrylic bars** — A translucent bar stays fixed across each shelf viewport at the lower third of the covers while books swipe horizontally underneath it. Shelf colors control the title and bar tint. The glossy edge and soft shadow are decorative, and taps pass through to the covers.
- **Library filters** — **By Shelf** groups books by their assigned shelf. **All Books** shows every accessible book once. The **Assign to shelf** choices in Add Book and Edit Book list actual shelves, starting with **Main Shelf**.
- **Shelf creation** — Tap **Edit Shelves** and **+ New Shelf** to add a shelf inline. Custom shelf names are unique regardless of capitalization. The color dropdown controls the shelf title and acrylic bar.
- **Shelf removal** — Confirm removal with the red × beside a custom shelf. Its books move to the protected Main Shelf.
- **Cover color** — In Add Book or book editing, expand **Cover color** for the shared hue, saturation and lightness controls. The swatch and cover update live. Enter six hex digits with an optional # for an exact color. The reader uses the existing preset page colors or derives a light page tint from a custom cover. Cover colors stay in local bookshelf state, including for offline books. Reloading clears them and collaborators see their own choices.
- **Placement and editing** — Use **Add Book** or tap a book you created in **Edit Shelves**. The cursive title has a dedicated header above the photo or video. Create book and Save changes sit in a safe-area footer. Collaborators can move shared books between their own shelves using **Move to**.
- **Cover media** — Choose a photo, Live Photo or video from the library. Replacing a video with a photo restores photo framing and zoom. Cover videos use a local URI in bookshelf state and reset on reload. They are separate from the paired motion resource of a Live Photo.
- **Session limits** — Shelf names, assignments, acrylic tints, and ordering live in bookshelf state per account. They survive navigation and refresh while the bookshelf stays mounted. Reloading the app resets the shelves, colors, and order. Shared books can have different placements for each collaborator. No shelf data is written to Supabase.
- **Deletion confirmation** — The **Are you sure?** prompt warns that photos cannot be recovered after deletion. For shared books, confirming sends a vote and the book stays visible until both users agree.
- **Creator-controlled sharing:** The creator sets `is_shared` and assigns the second user as a collaborator; clients cannot transfer ownership, downgrade a shared book, or remove a collaborator directly.
- **Database-enforced deletion:** Solo books can be deleted directly by the creator. Shared books require mutual agreement via `set_delete_vote(p_book_id, p_vote)` rather than client-side deletion.

## Edge Cases Handled
- **Pending deletion state:** Requesting deletion on a shared book surfaces a "Deletion requested" state (with cancel support) instead of removing the book immediately.
- **Decline / cancel:** Declining clears agreements and keeps the book on the shelf; cancelling removes only the caller's own agreement.
- **Duplicate / concurrent votes:** Repeating an agreement is idempotent; concurrent votes resolve in book-row lock order.

## Verification / Proof
- Schema and RPC behavior were exercised on local PostgreSQL 18 with mocked auth identities in PR #1.
- End-to-end UI flow on TestFlight and hosted Supabase concurrent voting: **not yet verified**.

## Next / v2 Debt
- Confirm live PostgREST/JWT behavior against hosted Supabase.
- Polish cover open/close transition timing after device testing.
