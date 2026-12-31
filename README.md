# Sheep & Meep

A private iOS scrapbook for two people. The Expo/React Native client uses Expo Router for the bookshelf and page canvas. Supabase Auth and Postgres row-level security govern solo and shared books, including mutual deletion. Cloudflare R2 holds compressed previews for swiping and full-resolution originals for viewing and redownload. The local starter supports session-only edits.

The MVP budget assumes Supabase Free, 10 GB of free R2 storage and zero R2 egress charges. The spec estimates about $0.74/month at 50 GB or $1.67/month at 100 GB for storage. These are planning estimates.

## Project docs

- [Ground-truth spec and cost assumptions](docs/00-codex-spec.md)
- [Architecture and schema](docs/01-architecture-and-schema.md)
- [Bookshelf and permissions](docs/02-bookshelf-and-permissions.md)
- [Canvas and gestures](docs/03-canvas-and-gestures.md)
- [Media pipeline and storage](docs/04-media-pipeline-and-storage.md)
- [Validation and MVP scope](docs/05-validation-and-mvp-scope.md)
- [TestFlight release prerequisites, verification and deployment retro](docs/06-deployment-and-retro.md)
