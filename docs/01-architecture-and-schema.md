# Architecture and schema

The migration in `supabase/migrations/20261231000000_mvp_schema.sql` creates the five MVP tables. Book ownership lives on `books.created_by`. A single optional collaborator row identifies the second person. Provisioning the two Auth accounts is a deployment prerequisite. Only the creator can add the other account, and insertion marks the book shared atomically. A book created as shared needs its collaborator assigned before voting can begin.

Pages have unique zero-based indices per book. Items belong to one page, use 0-100 coordinates, and allow a null caption or up to 100 characters. Preview and original URLs identify media assets. For Live Photos, the exact paired-resource storage representation is TBD. Upload status and ETag are metadata; camera-roll removal requires independent verification of the stored original.

## Access and deletion

Authenticated members can read the book and edit its pages and items. Only the creator edits the cover or title and can directly delete a solo book. Clients cannot transfer ownership, move rows between parents, remove a collaborator, or downgrade a shared book. A collaborator can read their own membership row. Membership, page, item and vote rows cascade on book deletion.

Use the authenticated RPC `set_delete_vote(p_book_id, p_vote)` for shared deletion. Direct vote writes are disabled. The function checks membership, takes the book row lock, and applies the decision within one transaction.

| Input | Effect |
| --- | --- |
| true | Record the caller's agreement. One vote means **Deletion requested**. Repeating it still counts once. The second distinct agreement deletes the book. |
| null | Cancel the caller's own agreement. |
| false | Decline and clear all agreements. The book stays on the shelf and any later request starts fresh. |

Concurrent decisions take effect in book-lock order. Once deletion commits, a later decision fails. The typed client in `src/lib/supabase.ts` uses the two public Supabase environment variables and grants no elevated privileges.

## Verification / Proof

- Applied the migration to a temporary PostgreSQL 18 database with mock auth users, roles and auth.uid(). As the authenticated role, exercised solo creation, collaborator insertion, blocked direct shared deletion, duplicate agreement, decline, cancellation, and deletion on the second distinct agreement.
- Both TypeScript checks passed. No hosted Supabase deployment, real JWT/PostgREST access test, concurrent-session test, R2 integrity check, or device media deletion test was performed.
- Expo lint passed with its automatically generated configuration. The iOS smoke command bundled successfully but failed at simulator boot because Windows lacks xcrun. Device runtime remains unverified.
