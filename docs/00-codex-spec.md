# Sheep & Meep — Codex Ground-Truth Spec

Treat this file as authoritative. Do **not** invent endpoints, libraries, database columns, UI states, or web fallbacks not specified here. If something is ambiguous or missing, leave a `TODO` comment or ask rather than guessing.

## 1. Product & Constraints
- **Users:** Fixed 2-user private app (user + girlfriend).
- **Platform:** Native iOS only via Expo + EAS TestFlight (no Mac/Xcode locally; **no React Native Web fallback**)[cite: 1].
- **Target sprint:** 4-hour MVP with two-phase media hooks (core TestFlight build first; native Live Photo pairing & camera-roll deletion verified before destructive use)[cite: 1].
- **Cost envelope:** Supabase Free (Auth + Postgres + RLS) + Cloudflare R2 two-tier storage ($0 egress, 10 GB free; ~$0.74/mo at 50 GB, ~$1.67/mo at 100 GB)[cite: 1].

## 2. Core User Flows & Non-Negotiable Rules
- **Bookshelf & Cover:**
  - Opening screen shows a closed hardcover book titled **"Sheep & Meep"** with a cover photo[cite: 1].
  - Closing/exiting a book returns to the bookshelf where users can view, create (custom name + cover photo), or delete books[cite: 1].
- **Permissions & Mutual Delete:**
  - Book creators choose whether to add the other user as a collaborator[cite: 1].
  - Solo books: creator-only access/deletion[cite: 1].
  - Shared books: deletion requires mutual agreement (`mutual_delete_votes`); show a pending `"Deletion requested"` state (with cancel option) while waiting, and keep the book on the shelf if declined[cite: 1].
- **Navigation & Canvas:**
  - Opening a book expands full-screen with TikTok-style page swiping[cite: 1].
  - Explicit **Edit / Arrange** toggle separates page swiping from dragging/rotating items[cite: 1].
  - Store item coordinates as percentages (`x%`, `y%`) plus `rotation` and `z_index` for cross-device parity[cite: 1].
  - Enforce an overlap cap (bounding-box / snap-back threshold acceptable for MVP)[cite: 1].
  - View-mode two-tap rule: **tap #1 brings item to front (`z_index`)**, **tap #2 opens full-screen**[cite: 1].
- **Media Rules:**
  - Pre-loaded MVP items start with **no descriptions**[cite: 1].
  - New uploads support a **100-character max** caption[cite: 1].
  - Videos preview only the **first 5 seconds** on the canvas[cite: 1].
  - Live Photos autoplay on initial page entry (paired still + short clip slot in schema; stub/fallback cleanly if native bridging is deferred)[cite: 1].
  - **Gated "Remove from iPhone":** Only unlock after verified upload confirmation (ETag/checksum/status); support redownloading to iPhone[cite: 1].

## 3. Stack & Local Cache Boundaries
- **Client:** React Native + Expo, TypeScript, `react-native-gesture-handler`, `react-native-reanimated`, `expo-sqlite`, `expo-file-system`[cite: 1].
- **Backend:** `@supabase/supabase-js` (Auth, Postgres, RLS)[cite: 1].
- **Storage:** Cloudflare R2 — compressed previews/5s clips for swiping; full-res originals/Live Photo pairs for full-screen & redownload[cite: 1].
- **Env vars (never hardcode):** `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_R2_BUCKET_URL`[cite: 1].

## 4. Anti-Hallucination Rules for Codex
- Do **not** add web routes, `.web.tsx` fallbacks, public sign-up flows, comments/reactions feeds, or unrequested billing/analytics SDKs[cite: 1].
- Do **not** claim R2 ETag/checksum verification or `PHPhotoLibrary` deletion passed until wired and actually tested[cite: 1].
- Keep changes scoped to the active task branch and update the corresponding `docs/01-architecture-and-schema.md` through `docs/06-deployment-and-retro.md` entry[cite: 1].