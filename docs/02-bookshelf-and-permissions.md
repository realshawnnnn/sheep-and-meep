# Bookshelf and Permissions

## Goal
Provide the **Sheep & Meep** bookshelf and hardcover cover transition for two fixed users, supporting solo books and shared collaborator books with mutual-delete voting.

## Decision / Trade-off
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