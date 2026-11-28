# Storage verification

Run `node tests/storage.mjs` after a successful production build.

The test invokes the actual compiled Worker in Miniflare with an isolated D1 database and synthetic trusted identity headers. It verifies creation, independent readback, updates, server-owned history, stale revision rejection, unauthenticated access rejection, owner isolation, foreign-Origin rejection, concurrent duplicate-creation rejection and invalid-input rejection. The test database is discarded on exit; production records are not changed.

This does not verify production Sites identity dispatch, user sign-in, or the hosted production database. Those require an authenticated browser session. M365 coverage shown in the UI remains a documented snapshot, not a live integration.

Run `node --experimental-strip-types tests/management.mjs` for the pure evidence, follow-up and visit-comparison rules. Storage tests also verify required evidence metadata and preservation of manual follow-up/risk fields across source refreshes. UI tests use synthetic data only.
