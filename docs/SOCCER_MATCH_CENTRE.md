# Soccer Match Centre v1.3.0

This is an incremental update to the existing PaperBet application. Existing project: `appgprj_6ae649c281f88191908046279dd1e693`. URL: https://paperbet-parks.diladiop.chatgpt.site . Keep owner-private access, `DB` D1 binding, configured secrets and hourly automation `Automation_d11c912376d4819185e1605027666626`. No D1 migration or destructive data operation is part of this release.

## Shared implementation

`soccer.js` defines exact featured order, verified ESPN slugs and timezone-aware date bounds. `espn.js` supplies reusable daily fixtures and the original odds verification/results adapter. Both `worker/index.js` and `server.js` expose `GET /api/soccer?date=YYYY-MM-DD&timezone=IANA_ZONE&batch=0..3`. Omitting batch checks all 20 competitions. Each response carries sorted competition metadata, zero or more actual fixtures, error states and source timestamps. The UI requests two five-competition groups at a time and shows progressive results. Empty sections are not rendered. Failures are summarized separately and never presented as proof no fixtures exist.

Upcoming non-soccer browsing is unchanged. MLS remains in the league mapping for old wagers, history filters and settlement, but not the featured soccer registry. Soccer fixtures use the original exact ESPN event ID with the existing day-qualified storage key. Starts are filtered within a half-open local-date interval; kickoff display remains device-local. No aggregate game IDs or name-only matching is introduced.

Upstream concurrency is capped at four per provider instance; the client issues at most two batch requests concurrently. In-flight fetches deduplicate independently for browsing versus verification, avoiding a verification call accidentally sharing an older browse response. Browsing is cached 45 seconds in a bounded 240-entry memory map; the hosted Worker also uses the platform Cache API across isolates. Cache failures do not break the feed. HTTP Age above 120 seconds fails closed. Rate-limit responses introduce a one-minute backoff, and later refreshes retry. Caching is server-side only; API data is never stored in the PWA shell cache.

Date navigation cancels old requests and checks a monotonically increasing epoch before any mutation, including error/finally paths. Local civil-day arithmetic avoids UTC-slice defaults and 24-hour stepping across DST. Tests cover New York 23/25-hour days and UTC+14/-11. The calendar supports previous dates, today and future dates; source availability determines actual coverage.

Feed-supplied crests and competition logos are used as remote identification images only from `https://a.espncdn.com`. Other image URLs are rejected. Original initial badges and Unicode country/region flags provide fallbacks. No trademark artwork is copied into the repository and no license to redistribute it is asserted. Source availability is not a license grant; public expansion needs an asset-rights review. This owner-private app retains its existing identity.

## Settlement and durability

All 20 competitions and historical MLS use regulation time including stoppage, excluding extra time/shootouts. Only verifiable first/second-period goal values count. ESPN's observed summaries sometimes omit period numbers and provide ordered `displayValue` goal arrays; the first two entries are halves and later entries are excluded. Explicit numbered arrays are matched by period ID. Invalid/null/missing half values remain unresolved. Final AET/penalty statuses are not sufficient without these half scores. No full-score/aggregate fallback exists. Verified sampled payload shapes and regression evidence are in `soccer-odds-investigation-v1.3.0.json`.

D1 schema, migrations, atomic debit/settlement triggers, request deduplication and existing hourly `settle_paperbet` / `paperbet_health` MCP contracts are preserved. New accepted market snapshots add provider/bookmaker/outcome metadata without rewriting old records. D1 regression tests cover new soccer singles and cross-competition parlays, ambiguous regulation scores, correct payouts and retry idempotency. The optional standalone Node edition adds a durable leg table, transactional parlay placement and aggregation; existing SQLite sessions/bets remain intact.

## Verification

35 automated tests pass: original ledger/API tests plus exact competition order, historical MLS mapping, missing odds, live/final locks, matching source identity, per-competition failures, bounded concurrency, caching/dedup, bookmaker pinning, source-age failure, timezone boundaries, rapid date switching, Node parlays, D1 soccer tickets and PWA revision. Tests use deterministic fixtures only in test storage. Read-only probes of the built Worker queried genuine ESPN responses, found multiple competitions and ten future Copa del Rey games without odds, and asserted **zero database accesses**. No wagers or simulated data were inserted into the live ledger.

Production commands:

```
npm test
npm run build
npm run build:worker
node --check dist/server/index.js
```

The Node build and Worker build share `dist/`, so **run build:worker last for Sites deployment**. The Worker artifact contains `dist/server/index.js`, `.openai/hosting.json`, and unchanged Drizzle migrations/metadata when packaged for Sites. Never upload the standalone Node artifact to Sites.

`WORK_MODE_HANDOFF.md` records the exact release SHA/branch and targeted deployment instructions after the implementation commit exists. Hosted source and GitHub can have historical different commit IDs; both histories are retained when synchronizing this release. Never force-replace either project or database.

Browser/physical-device limit: no `cua_repl.js` or `sites-preview` infrastructure is installed in this managed environment, so mobile layout/touch, native calendar, real crest rendering, Safari/PWA install and service-worker activation were not browser-certified. UI markup, selectable/locked prices and async response ordering are exercised independently. Physical iPhone verification remains required.
