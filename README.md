# PaperBet v1.7.0 — My Bets match timelines

Tap a game in My Bets, including each individual parlay leg, to open its match timeline. The view shows home/away teams, current or final score, scoring team, match clock, player when supplied, period and score progression when verified. Soccer stoppage time is preserved, extra-time goals are labelled and shootouts are excluded. NHL goals and other sports scoring plays use the available summary feed. Missing or inconsistent details show partial/unavailable states.

Live and unfinished match views refresh every 30 seconds while open. Final timelines stop polling. Manual refresh is available. Requests are cached/deduplicated server-side. The independent dialog leaves the current virtual stake and parlay draft intact. Responses from earlier match openings cannot overwrite the current match.

GET /api/match?betId=<owned wager>&leg=<optional leg index> checks ownership before requesting the stable ESPN event ID. Both Node and Worker support singles, parlays and archived sessions. Requests never change balances, accepted odds or settlement decisions. During feed outages, a saved verified regulation timeline may be shown with its saved time and limitations. No database migration or scheduling changes.

118 automated tests pass, including ownership, archived lookups, stopped/duplicate requests, saved fallback, stoppage/extra-time ordering, missing/VAR data and HTTP routes. Node/Worker builds and syntax checks pass. Genuine ESPN summaries for Bayern–Slavia (2026-12-08, eight goals) and Boston–New Jersey (2026-12-12, eight goals) were checked against displayed teams/times/progression. These were read-only checks. Physical iPhone/Safari visual verification remains outstanding.

Deploy to existing private project appgprj_6ae649c281f88191908046279dd1e693. Preserve D1 DB, runtime secrets, plugin and hourly settlement. Build Worker last, package the same migrations 0000–0003 with dist/server/index.js and the hosting manifest. The exact release SHA is the tip commit (`git log -1 --format=%H`).

---

# PaperBet v1.6.1 — iPhone icon correction

Re-export original B logo lettering and mint triangle over a full-bleed purple gradient, with additional space inside the platform icon mask. The original sheet remains archived. The previous navy margins and baked-in rounded frame are removed. Gradient corners are reconstructed from the original palette to fill the square. Source lettering is preserved. Regenerate checked-in icons using `bash scripts/build-icons.sh` (ImageMagick required only for this asset step).

Versioned icon URLs and a new PWA cache revision are included. All 106 tests and both builds pass. Rounded-mask preview checked. Physical iPhone verification remains outstanding. iOS may require removing and re-adding the Home Screen shortcut to refresh its icon.

Deploy to the same owner-private project, URL, D1 binding, plugin and scheduler with existing runtime secrets. No ledger or settlement changes. The complete release source SHA is available from `git log -1 --format=%H`.

---

# PaperBet v1.6.0 — Indigo design

The approved design is now the release on `main`. Midnight blue panels, lavender controls, mint winnings, custom SVG navigation and sport icons, a stadium bankroll card, compact fixtures and a redesigned light theme. The logo is original B Sport italic, extracted directly from the approved comparison. Its wordmark, original P, mint triangle and top-left gradient are preserved as source pixels. Source sheet and extracted artwork are in docs/brand/. App icons add a small navy margin to make a square without stretching the artwork. Header/favicon, Apple touch icon, install icons and push icon share the artwork. The SVG wraps the PNG to preserve the selected lettering exactly. Existing singles and cross-competition parlays retain the docked slip and visible balance.

The previous release is saved at tag `v1.5.0`, commit `fa6979c1fe3f53e1299fbf3b4f2717c60e20e715`. The original design experiment remains on `design/indigo` at `769d8641aa16bc540c05a929d683e3d948f334cf`.

No schema, bankroll, history, odds verification, settlement rules, push keys, access policy or background schedule changes. Existing limitations for feed availability, hourly background checks and physical iPhone push delivery still apply. iOS may retain an installed Home Screen icon until the app is re-added. The served manifest and Apple touch icon include the new logo.

106 automated tests pass. Node build, Worker build and Worker syntax checks pass. The design was checked in Chromium at 320–1280 pixels, with dark/light palettes, date/sport navigation, the compact/expanded slip and an offline reload. Physical iPhone/Safari rendering and icon refresh require device verification.

Deploy only to existing private project `appgprj_6ae649c281f88191908046279dd1e693` at https://paperbet-parks.diladiop.chatgpt.site. Preserve D1 `DB`, plugin, runtime secrets and hourly scheduler. Build with `npm run build:worker` last and package `.openai/hosting.json`, `dist/server/index.js`, migrations 0000–0003 and the migration journal. The exact source SHA is the tip of this release (`git log -1 --format=%H`).

---

# PaperBet v1.5.0 — Optional per-wager push notifications

Settings → Bet notifications enables device push. Separate encrypted alerts show each wager's stake, accepted American odds, loss/win/void, profit and full return for wins; green win indicator, with green winnings inside My Bets (OS text colours cannot be styled). Starting-soon alerts target fifteen minutes before the first event of each ticket; already started/settled reminders are suppressed. Background cadence remains hourly, so precise closed-app fifteen-minute reminders remain incomplete without a minute-level scheduler. This limit is visible in Settings and docs/PUSH_NOTIFICATIONS.md.

103 tests and both production builds pass. Additive migration 0003_push.sql creates device subscriptions and an atomic notification outbox; existing bankrolls/history/settlement rules preserved. Push messages require explicit browser permission. Safari/iPhone push requires the Home Screen app, iOS 16.4+, and physical-device verification is outstanding. VAPID runtime secrets configured separately, never in source. Keep them stable.

Branch main; exact release SHA is this release commit (git log -1 --format=%H). Deploy the Worker archive including migrations 0000–0003 and journal to existing private project appgprj_6ae649c281f88191908046279dd1e693 with its existing D1/URL/plugin/scheduler. Source and full operational detail: docs/PUSH_NOTIFICATIONS.md.

---

# PaperBet v1.4.4 — Live two-goal settlement and active recovery

Verifies a live regulation goal timeline against current summary scores, stable team/event IDs, scoring event IDs and ordering, excluding extra time, shootouts, incomplete totals and ambiguous VAR. An accepted soccerTwoUp team selection can now settle Won during regulation when it reaches a verified two-goal lead. Singles pay once and parlay legs can win before the ticket finishes. Live evidence is labelled as the score at payout, not a final result. No live losses or speculative results are introduced.

Hosted state refresh now retries up to four due events for the signed-in user, including archived sessions, with a 30-second per-event gate, existing settlement lease and idempotent ledger writes. Existing browser polling runs each minute and on foregrounding. My Bets gains Refresh results to retry immediately. Node state refresh also checks settlement with throttling. Background hourly task and plugin remain intact; this is not continuous server push or sub-minute background scheduling. Stoppage-time goals sharing capped seconds use explicit added minutes or distinct wallclock timestamps; ambiguous ties stay unverified. Unknown evidence still cannot be replaced by fabricated wins or losses.

Validation: 96 tests and both builds pass, including live wins, no duplicate credits, early-winning parlay legs, incomplete/VAR/extra-time rejection and stoppage ordering. Physical iPhone verification outstanding. No migrations, resets, source-policy or deployment replacements. Branch main, exact SHA is this release commit (git log -1 --format=%H). Deploy Worker to existing private project appgprj_6ae649c281f88191908046279dd1e693 with D1/plugin/scheduler retained; run settlement afterward for due events. Prior notes below are historical.

---

# PaperBet v1.4.3 — Headed goals and settlement evidence

Recognizes ESPN's verified goal---header scoring event type. The real December 8 Aston Villa/PSG (401915286, 1–1) and Bayern/Slavia (401915284, 3–5) summaries reproduce the issue: headed goals previously made otherwise complete regulation timelines fail verification. Archived source fixtures and tests verify neither selected PSG nor Bayern attained a two-goal lead. End-of-regulation, goal IDs, team IDs, score totals, ordering and ambiguous-VAR checks remain required. A team with fewer than two verified regulation goals cannot have attained a two-goal lead and can settle normally without a full timeline. Accepted prices/rules unchanged.

Unresolved bets now display saved authoritative final scores; verified goal timelines show minutes and running scores, selected-team two-goal outcome and an ESPN match link. Unverified regulation totals remain explicitly labelled, never used to settle. No schema, balance reset, access policy or scheduler changes. Validation: 92 tests pass, including real-feed regressions and unresolved recovery without duplicate ledger entries; Node/Worker builds pass. Physical iPhone verification outstanding. Branch main; SHA is this release commit (git log -1 --format=%H). Deploy existing private project appgprj_6ae649c281f88191908046279dd1e693 preserving D1 and plugin; run the existing settlement tool afterward to retry due wagers.

---

# PaperBet v1.4.2 — Fixture research only

Removes the Suggested Legs section from Home/All sports and Soccer. Individual eligible soccer fixtures retain Research this fixture, with the same sourced research and existing slip integration. No backend, ledger, data, access-policy or settlement changes. PWA assets versioned 1.4.2. Existing 88 tests and both production builds pass; physical iPhone verification outstanding. Branch main; release SHA is this commit (git log -1 --format=%H). Deploy Worker to existing private project appgprj_6ae649c281f88191908046279dd1e693 preserving D1 and its scheduler.

---

# PaperBet v1.4.1 — Suggested Legs recovery

News-feed outages no longer veto otherwise eligible form-based suggestions: these show an explicit results/schedule-only coverage warning. Actual relevant availability headlines, insufficient results and aggregate-context safeguards still withhold picks. RSS cache-read failures now fall through to a genuine feed fetch; source failures include safe HTTP/timeout diagnostics. Existing negative context cache entries are invalidated by form-v2 keys. No fabricated news or weakened financial checks.

Research more games advances beyond the first six; skipped-match reasons appear in Suggested Legs instead of leaving an unexplained empty panel. All 88 automated tests pass; Node and Worker builds pass. Physical iPhone verification outstanding. No migration or bankroll/settlement changes. Branch main; exact source SHA is this release commit (git log -1 --format=%H). Deploy the Worker artifact to the existing private project appgprj_6ae649c281f88191908046279dd1e693, keeping D1, URL, plugin and scheduler.

---

# PaperBet v1.4.0 — Suggested Legs

Adds on-demand soccer suggestions and per-match research with all-competition past and upcoming schedules, home/away and goal records, sampled opponent form, rest/congestion, cup/aggregate cautions and attributed BBC Sport/Guardian headlines. Show reasoning, sources, sample coverage and missing information; withhold weak/unsupported picks. Provider-listed starting XIs appear when available, but complete injury/suspension coverage is not claimed. This is an uncalibrated form heuristic, not a win-probability or value model. See docs/suggested-legs.md for exact methodology, sources, safeguards and limits.

Find suggested legs checks up to six available fixtures, two analyses at once. Research this match covers any eligible featured soccer fixture. Add leg to slip uses existing singles/parlays and fresh-odds acceptance. No automated bets or ledger changes. Node/Worker share the feature, with controlled requests and serialized context/news caches. PWA shell v1.4.0.

Validation: 85 automated tests pass, both production builds pass, and the bundled Worker parses. Real-feed research of Coventry City/Ipswich confirmed both teams’ ten-result samples, upcoming fixtures and three-opponent samples; news feeds were available but contained no matching headlines. Physical iPhone verification remains outstanding. No migrations, data resets, project/database replacements, access-policy or hourly settlement changes.

Branch main. Exact release SHA is the commit containing this entry (git log -1 --format=%H). Build Node then Worker last; package .openai/hosting.json, dist/server/index.js and existing drizzle migrations; push this exact source to GitHub and the existing Sites source branch. Deploy only to appgprj_6ae649c281f88191908046279dd1e693 at https://paperbet-parks.diladiop.chatgpt.site, preserving D1, owner-private access and installed plugin.

---

# PaperBet v1.3.12 — Current live scores

Pending live singles and parlay legs show current ESPN scores with explicit Home/Away names and retrieval time. Scores follow provider event IDs and competitor homeAway roles, preserve actual zero scores, support scalar/object scoreboard values, and never substitute zero for missing data. Missing scores show Current score unavailable. Uses existing one-minute/foreground status refresh and shared cached requests; no extra provider calls, migrations or settlement changes. Both Node and Worker updated through shared provider/UI.

Validation: 73 tests pass; Node and Worker production builds pass. Physical iPhone verification outstanding. Branch main; release SHA is the commit containing this note (git log -1 --format=%H). Deploy Worker artifact to existing private project appgprj_6ae649c281f88191908046279dd1e693, preserving its D1, URL and background job.

---

# PaperBet v1.3.11 — Live wager indicators

My Bets refreshes pending singles and parlay legs from ESPN scoreboards independently of hourly settlement. Stable event IDs are matched; league/date requests coalesce and use the existing four-request limit and 30-second cache. Confirmed in-progress matches show red LIVE dots and match detail; their pending parent parlays appear in Live and Open. No live inference from kickoff alone. Missing feeds preserve ledger states; final/canceled results do not trigger payment through this display path. Match status refreshes with state each minute, on navigation and on app foregrounding. Both Node and Worker use the same provider method.

Verified genuine ESPN event 401936401 (Racing Santander at Reus FC Reddis) was STATUS_FIRST_HALF / in at 11 minutes on December 1, 2026. All 71 tests and both production builds pass. No migrations, bankroll or settlement changes. Physical iPhone verification outstanding. Branch main; release SHA is the commit containing this note (git log -1 --format=%H). Build Node then Worker last and deploy Worker artifact to existing private project appgprj_6ae649c281f88191908046279dd1e693, keeping its D1 and hourly job.

---

# PaperBet v1.3.10 — USA broadcaster aliases

ESPN's USA Net (plus USA, USA Network and HD variants) now displays USA (via Sling). Other broadcasters retain their separate FMHY grouping. Labels only; no links, rights guesses, database changes or migrations. Existing private Site and data preserved. Validation: 68 tests and both production builds pass. Physical iPhone verification outstanding. Branch main; release SHA: git log -1 --format=%H for this release commit. Deploy the Worker artifact to existing project appgprj_6ae649c281f88191908046279dd1e693 using the existing configuration.

---

# PaperBet v1.3.9 — Ways to watch

Fixture cards show labels only: Paramount+, Peacock, USA (via Sling), or FMHY for other ESPN-listed broadcasters. Actual other channel names remain visible; FMHY is a user-defined label, not a verified broadcaster. No viewing links or additional feed requests. US geo listings are preferred; foreign listings are excluded, unspecified geography is identified, and missing listings show Not listed. Availability still requires checking the relevant app/subscription.

Shared ESPN normalization updates both Node and hosted Worker. No database migrations or betting/settlement changes. Existing private Site, D1, balances, history and hourly job are preserved. Build Node then Worker (Worker last); deploy dist/server/index.js with existing .openai/hosting.json and migrations to appgprj_6ae649c281f88191908046279dd1e693. Branch: main; exact release SHA is the commit containing this entry (git log -1 --format=%H). Validation: all 67 automated tests pass; Node and Worker production builds pass. Physical iPhone verification remains outstanding.

---

# PaperBet

Independent, mobile-first virtual-money sportsbook. No Little Big Arcade source, assets, database, or deployment is used. No real deposits, withdrawals, purchases, or prizes.

## v1.3.8 — bottom navigation balance

The active practice session's available virtual balance is now displayed above the four bottom navigation tabs on every app section. It reads the existing server-state balance, including after accepted wagers, resets and settlement refreshes. Archived stats filters do not replace it with an old session's balance. Navigation, quick slip and expanded drawer share the updated bottom-height variable so the balance row does not overlap placement controls. No extra requests, ledger edits or schema changes. All 64 tests and both builds pass; physical iPhone verification remains outstanding.

## v1.3.7 — Open includes live bets

My Bets → Open now includes scheduled/open, live and unresolved wagers. Live remains a separate subset view, while Settled contains only won/lost/voided wagers. All Bets continues including every status. No bet statuses, bankrolls, payout rules or stored records are changed. All 64 existing tests and both builds pass.

## v1.3.6 — iPhone Home Screen top safe area

The application shell now reserves the iPhone's `safe-area-inset-top` plus 12px before the header. Small installed PWAs use a minimum 44px status-bar buffer if iOS reports zero inset. Sticky date controls and expanded dialogs respect the same protected area, and a noninteractive background strip keeps scrolled content out of the status area visually. Versioned assets/PWA cache are 1.3.6. All 64 existing tests and both builds pass; physical iPhone verification remains outstanding. No user data or betting logic changes.

## v1.3.5 — compact fixture layout correction

Removed the old direct-span flex-growth selector that expanded missing-crest initials into wide ovals and compressed the home team's name/form. Team rows now use fixed 25px crest cells, a shrinkable name/form column and a separate score column. Real crests and fallback initials share identical size constraints. Long names wrap in their own column; on very narrow screens the redundant Latest-right caption is hidden while the newest-result underline remains. No fixture, odds, form, betting or ledger logic changed. Versioned shell assets ensure the CSS refreshes. Existing 64 tests and both builds pass; physical Safari visual verification remains unverified.

## v1.3.4 — recent form and explicit Home/Away

Each soccer team now shows up to five genuine W/D/L results from ESPN's scoreboard `form` field. Green W = win, grey D = draw, red L = loss. The display is oldest-to-newest, with the latest result underlined on the right. The newest-first source convention was verified against the dated `lastFiveGames` records for Coventry City and Ipswich Town, including a non-palindromic away-team sequence. Minimal source evidence is in `docs/team-form-observation-v1.3.4.json`. No extra per-team or per-match requests are needed for normal browsing.

These are the feed's recent-form snapshots at retrieval, not a reconstructed historical pre-kickoff dataset. A missing/invalid form string is labelled unavailable; fewer than five supplied results are shown without fabricated fillers. Home/Away comes from provider-designated competitor roles, independently of array order. Home is above Away on all fixture cards. The compact/expanded bet slip and My Bets explicitly label both roles. Neutral venues are distinguished from home advantage. New accepted market snapshots preserve the context without changing financial rules or rewriting historical wagers.

All 64 automated tests and both builds pass. Existing balances, odds verification, 2-goal practice rules, parlays, D1 schema and hourly settlement integration remain unchanged. Physical iPhone rendering/touch checks remain unverified.

## v1.3.3 — seven additional soccer competitions

Featured soccer coverage now includes 27 unique competitions. Added Turkish Süper Lig, Portuguese Primeira Liga (Liga Portugal Betclic), Dutch Eredivisie, DFB-Pokal, Coppa Italia, Supercoppa Italiana and Coupe de France. The original 20 retain their exact priority, with Champions League first. Existing screenshot competitions were retained without duplicates; Liga Portugal Betclic is the same competition as Primeira Liga.

All seven new ESPN endpoints were checked on December 1, 2026 and returned matching league metadata; evidence is in `docs/league-expansion-v1.3.3.json`. The selected date contained four DFB-Pokal games and one Coppa Italia game. Empty dates do not mean a league is unsupported, and fixture support does not guarantee moneyline availability. Prices remain locked when unavailable.

Soccer batching and loading counters derive from the catalogue instead of a fixed 20/four-batch limit. The sixth batch holds the final two additions, and today's all-sport overview checks all 27 soccer competitions plus the existing six other-sport leagues. Source mappings, regulation-time settlement and the accepted 2-goal practice rule extend through the same shared registry. No schema, identity, bankroll, old bets, plugin or scheduler changes. Both build targets and 58 automated tests pass. Physical iPhone verification remains outstanding.

## v1.3.2 — quick slip, 2-goal practice payouts and settled results

Tap a genuine price to open a compact persistent bottom slip. Enter a virtual wager and press Place Bet without an extra review step. Additional distinct games automatically turn the same draft into a parlay with updated leg count and combined odds. Tap the summary to expand all selections, individual prices, match details and optional journal. Tapping a selected price removes it; choosing another outcome in the same game replaces the existing leg. Draft values survive routine fixture refreshes. Stale prices still require explicit changed-price acceptance before placing.

New soccer team-win picks from this UI explicitly accept a **bet365-style 2-goal lead practice rule**. It is stored in each accepted market (including each parlay leg), never retroactively applied to old wagers, and does not change the actual bookmaker supplying the ESPN odds. Draw selections remain standard regulation moneylines. This simulator is not placing bets through bet365 or guaranteeing its promotional eligibility.

Two-goal evidence comes from the final ESPN regulation-time `keyEvents` goal timeline, reconciled against verified half-score totals. Own goals are credited to the benefiting team; extra time and shootouts are excluded. Missing goals, duplicates, ambiguous ordering or VAR/cancellation markers leave an otherwise losing practice selection unresolved. No winner is invented. **The rule is verified after the final result; this is not an immediate live payout.** Actual regulation winners can settle normally without needing early-payout evidence. The hourly process and idempotent ledger are retained.

My Bets now includes a Settled filter and displays saved scores for singles and each parlay leg, plus verified 2-goal payout reasons. App/PWA version is 1.3.2. No schema change or bankroll reset is involved. See `docs/QUICK_SLIP.md`. Fifty-six automated tests cover the new interaction, changed-price acceptance, retry/double-tap behavior, verified lead reversals and D1/Node settlement; physical iPhone keyboard/layout verification is still outstanding.

## v1.3.1 — Worker lifetime fix and today’s Home

The Worker now creates its ESPN provider inside each request. In-flight fetch promises, limiter queues and response bodies never cross Worker request lifetimes. A canceled date load can no longer leave another request waiting on promises created by an ended request. The platform response cache still shares serialized fixture data; Node retains its normal long-running server cache.

Home starts with all supported sports for the device's current local date, grouped Soccer → Football → Basketball → Hockey → Baseball. Soccer keeps all 20 featured competitions; the remaining sections use NFL/NCAAF, NBA/NCAAB, NHL and MLB. Individual sport league browsers remain available. Daily fixtures without odds and completed/live games stay visible and locked. Clicking Home returns to today's all-sports view.

**Refresh games** retries the selected date across all current groups and bypasses fixture caches. **Reload page** reloads the app, guards an in-flight placement and confirms clearing an unplaced parlay. Automatic refresh does not repeatedly cancel an already-loading date. The PWA shell is v1.3.1 and application assets have versioned URLs and revalidation headers. Database schema, records, owner-private URL, provider attribution and hourly settlement are unchanged.

40 tests pass, including an interrupted-request isolation regression and all-sport Home order/date/refresh controls. Physical iPhone checks remain unverified. Earlier delivery notes below are retained as historical evidence.

## Current delivery status

The existing application has been continued as **v1.3.0**, adding a separate owner-private Sites HTTPS deployment with Cloudflare Workers and durable D1 storage. The Node/SQLite edition is retained. No Little Big Arcade files, project, storage or deployment are involved.

Live feed checks found and fixed two production adapter defects: NFL date-range requests fail, so fixtures are fetched by individual UTC day; odds arrays can contain null entries. Live access/coverage evidence is in `docs/live-coverage.json`; an actual ESPN final is in `docs/live-result.json`. These files are observations, never production input. No fallback odds/results are generated.

See `docs/HOSTED_OPERATIONS.md` for hosted architecture, scheduler setup, privacy, migration and verification limits.
## v1.3.0 Soccer Match Centre

Soccer opens a local-date match centre with all 20 featured competitions in the requested priority order. There is no Soccer league dropdown; other sports retain their existing league browsing. Date arrows, a native calendar and Today support past dates and at least seven days ahead, subject to the feed. Competition sections without fixtures are hidden. Scheduled fixtures without complete prices remain listed with disabled Home/Draw/Away controls, as do completed/live fixtures. Home appears above away. The existing single/parlay slip works across competitions. MLS is excluded from featured browsing, but remains supported for historical bets and settlement.

Four five-competition API batches load progressively, two at a time. The provider limits upstream requests to four, coalesces duplicates, caches browsing for 45 seconds (bounded memory plus the hosted Worker Cache API), and isolates errors per competition. Only the UTC day(s) intersecting the selected local civil date are fetched. A different date aborts the prior client request and invalidates its response epoch, so delayed results cannot overwrite the chosen date. The client sends its IANA timezone; server boundaries handle 23/25-hour DST days. Placement bypasses browsing caches, checks the exact accepted bookmaker and requires explicit changed-price acceptance.

All 20 ESPN slugs were independently queried and matched to returned league metadata. Empty dates do not prove unavailable competitions. Evidence: `docs/soccer-coverage-v1.3.0.json`. A read-only probe of the actual built Worker found 21 genuine completed fixtures across six competitions on November 29 and 11 fixtures across two competitions on December 1; ten of those future cup fixtures had no moneyline and remained visible. No ledger operations occurred during those probes. See `docs/worker-soccer-live-v1.3.0.json`.

Soccer settlement reads the first and second period's goals, including ESPN's observed ordered `displayValue` half-score arrays. It excludes subsequent extra-time and shootout periods, recognizes final AET/penalty statuses only with verifiable half scores, and leaves missing/ambiguous regulation results unresolved. Every new competition shares this rule; historical MLS uses it too. D1 identity, schema/migrations, existing records, hourly job and MCP tool contracts are unchanged. The optional Node edition now also supports distinct-game parlays with durable legs.

`docs/SOCCER_MATCH_CENTRE.md` documents the data flow, source/asset limits, verification and release procedure. **No qualifying completely free, account/key/subscription-free bet365 source was verified.** Sampled ESPN moneylines were labeled DraftKings (soccer) and Draft Kings (US sports), not bet365. ESPN remains the source. A complete explicitly named bet365 three-way quote is preferred if ESPN ever supplies one; missing markets are never synthesized. See `docs/BET365_FINDINGS.md`.

The app references feed-supplied ESPN CDN crest/logo URLs for private identification, with generated initial fallbacks and Unicode flags. It does not bundle those trademark assets, claim ownership, or infer a redistribution license from public accessibility. Missing/disallowed images fall back; no paid assets or bookmaker scraping are used.

PWA shell cache is `paperbet-shell-v1.3.0`; account/feed APIs are never cached offline. Old service workers activate after prior clients close, preserving in-flight slips. Physical iPhone/Safari, native calendar, image loading, Home Screen update/persistence and visual viewport checks remain unverified: this environment lacks the Sites preview/browser infrastructure. Automated UI markup and async navigation checks are not substituted for browser certification.

## Run the optional Node edition

Requires Node.js 24 or later. No npm dependencies or installation required.

1. Configure a stable random `SESSION_SECRET` of at least 32 characters in your server's secret manager. Keep it unchanged across restarts.
2. Optionally configure a strong `ADMIN_TOKEN` for reconciliation.
3. Run `npm start`. The app listens on port 3000 (override `PORT`).
4. Open the server through HTTPS for secure cookies and iPhone PWA installation. For local development only, use http://localhost:3000 with NODE_ENV unset.

Default `DATA_PROVIDER=espn` needs **no API key, paid account, or data subscription**. It still makes server-side HTTP requests to a public feed. It is not an offline data source.

`npm test` runs deterministic ledger, adapter, and API-handler integration tests. `npm run build` packages the standalone production server into `dist/`. JavaScript syntax checks can be run with `node --check` on source files. See `.env.example` for configuration names. The server does not load .env files automatically; Node's `--env-file` option or a hosting secret manager can supply them.

## Key-free real data

Default source: ESPN public scoreboard and event-summary feeds at `site.api.espn.com`. Genuine published moneyline prices are read from `competitions[].odds[].moneyline.{home,away,draw}.close.odds`; spread and total fields are never converted into moneylines. The adapter accepts only complete two-way or soccer three-way quotes for scheduled future events. It records the published bookmaker and stable ESPN event and team identifiers. No betting links or provider branding assets are copied into the app.

On October 31, 2026 the NFL feed exposed upcoming fixtures with DraftKings moneylines. Availability in other configured leagues is not guaranteed. Missing moneylines, missing soccer draws, unavailable feeds, and changed schemas result in an unavailable screen rather than generated prices.

**Important source limitations:** ESPN's public endpoints are undocumented and have no contracted SLA or guaranteed redistribution permission. Public access is not a commercial data license; review applicable terms before public distribution. The feed's price fields do not certify a sportsbook publication timestamp. PaperBet reports **retrieval time**, re-fetches quotes immediately before placement, rejects HTTP cache ages above 120 seconds, and requires acceptance of price changes. This cannot certify that a bookmaker's own price has updated recently. A documented licensed provider is needed if strict source-timestamp guarantees or commercial reliability are required. No claim is made that the key-free feed meets those guarantees.

Official public source inspected: https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard

Extensible league mappings cover NFL, NCAAF, NBA, NCAAB, MLB, NHL, Premier League, Champions League, La Liga, Bundesliga, Serie A, Ligue 1 and MLS. Configuration means the adapter can query a league; it is not a promise that moneylines are available. Event dates display in the device's local timezone.

An optional documented provider adapter is retained for `DATA_PROVIDER=odds-api`, requiring `ODDS_API_KEY`. See https://the-odds-api.com/liveapi/guides/v4/ . Its docs specify stable matching event IDs and a three-day completed-score window. Coverage is limited to selected sports. An active sport listing does not prove scores access or account entitlement. Verify current pricing and terms directly; this build does not assume free access. The paid adapter defaults to one region and moneyline only. Cached browsing reduces requests, but each accepted-bet verification bypasses the cache.

## Ledger and sessions

Amounts are integer USD cents. Fractional-cent payouts round once to the nearest cent. Stakes debit on acceptance; winning total returns credit once; losses pay zero; confirmed voids refund the stake. Accepted decimal odds are immutable and American odds are derived for display. A unique per-user request ID and immediate SQLite transactions prevent double-tap deductions and repeated settlement payouts. Single bets have an immutable market JSON snapshot with team/outcome IDs and period rules, leaving space for future bet legs.

On the hosted edition, normal visitors use Sites’ ChatGPT sign-in identity and durable D1 records; no separate PaperBet account is created. The following cookie/SQLite details describe the optional Node edition and identity-free service probes.

Balances, sessions, transactions, bets, final result snapshots and reconciliation audit records live on the server. Each browser has a signed HttpOnly SameSite session cookie, Secure in production. No account is required. Other browsers receive isolated ledgers; cross-device account sync and self-service session recovery are not implemented. Clearing cookies loses access to that anonymous ledger. Safari/PWA cookie sharing varies by installation and iOS version and must be physically verified. Export records regularly. A JSON export is a data backup, not a login credential or an automated import feature.

Starting a new session archives the old session. Open bets in old sessions continue to settle there. Current bankroll is available balance; open stakes are not treated as losses in performance metrics. ROI divides settled net profit by settled stakes and excludes voids. Win rate excludes void and unsettled bets. Filters apply to performance; bankroll history shows the full selected session and is labeled accordingly.

## Settlement and recovery

Hosted edition: an independent hourly Sites cloud task calls the private settlement tool. This replaces the Node interval; checks can be delayed and no scheduler/feed SLA is claimed. Settings exposes the last persisted check. See the hosted operations/delivery reports for the recorded run status.

The Node process checks eligible open/live/unresolved bets every five minutes and on startup. It runs without an open browser, **provided the host keeps the process running**. Only bets whose scheduled start has arrived are polled. ESPN event summaries are queried by stable provider event ID, including older events for outage recovery. Missing finals remain unresolved. Canceled, suspended, postponed and abandoned states do not automatically imply refunds: an administrator must verify the market's applicable void policy. Scheduling time alone never settles a bet.

Market definitions: NBA/NCAAB/NFL/NCAAF include overtime, NHL includes overtime/shootout, MLB includes extra innings; NFL ties void. Other unexpected two-way ties remain unresolved. Soccer uses regulation plus stoppage time and excludes extra time/penalties. When explicit period scores are present, only periods 1 and 2 count. Champions League or extra-time events without sufficiently explicit regulation scoring remain unresolved. Displayed bookmaker rules can differ in exceptional circumstances (shortened baseball, abandonment, rescheduling, etc.); those require reconciliation. Generic final data does not establish every bookmaker exception. This MVP is not a complete bookmaker rules engine.

The optional Odds API adapter uses its completed scores with a three-day lookback and stores observed results. Five-minute checks cost up to 576 credits/day per continuously pending league when completed-score requests cost two credits, before odds browsing. A small free quota is unlikely to support continuous multi-league use. If the host is down beyond the retention window, reconcile older unresolved bets using an independently verified source. Never assume missing scores mean a loss.

Run a single continuously active instance over one persistent SQLite volume. An external scheduler can also call `POST /api/admin/settle` with `Authorization: Bearer <ADMIN_TOKEN>` and `Content-Type: application/json` and body `{}`. This triggers checks; it never supplies a simulated outcome.

`POST /api/admin/reconcile` requires the same admin token and a JSON body containing `requestId` (16–100 word/hyphen characters), `reason`, `source` and a verified `result`. The result includes `id` (the accepted event ID), `sport_key`, `period`, `status`, `completed`, `authoritative` and two `scores` entries with names and integer scores. A verified void instead requires `status: "canceled"`, `"abandoned"` or `"voided"`, `authoritative: true` and `voidConfirmed: true`. Only an administrator should certify these fields after consulting the actual source. The request ID deduplicates reconciliation; audit logs preserve old/new results and reason. Corrections append ledger deltas rather than rewriting past transactions. If reversing an already-spent payout would make the session negative, reconciliation is blocked for manual review instead of violating bankroll constraints.

## Standalone HTTPS deployment

Use an always-on Node/Docker host with a persistent volume (for example a small VPS behind Caddy, or a container platform supporting persistent disks). Hosting fees depend on the chosen service; no free-hosting promise is made.

- Build the included Dockerfile or deploy `dist/` with `node server.js`.
- Mount durable storage at `/data` and set `DATABASE_PATH=/data/paperbet.sqlite`.
- Set `NODE_ENV=production`, stable `SESSION_SECRET`, optional `ADMIN_TOKEN`, and `DATA_PROVIDER=espn`.
- Put the app behind HTTPS. Keep the origin header and forwarded protocol accurate through a trusted proxy.
- Use one replica, enable automatic restarts, and disable sleeping. A sleeping free web host does not provide dependable settlement.
- Restrict admin access at the reverse proxy as well as by bearer token; rate-limit requests at the proxy for public deployment.
- Back up SQLite consistently using SQLite's online backup facility; do not copy an active main database file while ignoring its WAL. Encrypt backups and test restoration. Preserve the session secret.
- Check `/api/state` for settlement health. Alert on missed checks and unresolved bets. Monitor public feed availability/schema changes.

The original Node/SQLite artifact is not a Worker. The new `npm run build:worker` creates the hosted Worker artifact from the same UI/domain/feed code, with the asynchronous D1 adapter and embedded static assets. `.openai/hosting.json` selects only the independent PaperBet project. Sites applies the committed `drizzle/` schema migrations; runtime handlers never create tables. `npm run build` still produces the optional standalone Node edition. Never deploy that Node artifact to Sites.

## Verification limits

Hosted production API checks passed for genuine upcoming NBA odds, odds-change rejection/explicit acceptance, a real $1 fictional-stake placement, duplicate request protection and persistent D1 readback. The service updater ran with no browser and persisted health. HTTPS manifest, service-worker and icon assets are available. The test account is separate from the owner’s signed-in ledger. These observations supersede the original local-only status below; they do not certify a future real-event payout or physical iPhone behavior.

Automated tests cover mathematical payouts, persistence after DB reopen, win/loss/void processing, missing/postponed finals, soccer draw/period rules, NFL ties, stale price rejection, provider outage, request deduplication, odds changes, isolation, reset sessions, reconciliation and key-free feed parsing. API integration tests exercise real request handlers in-process so they run in environments restricting listening ports. Background settlement is invoked independently of any browser.

No live-provider end-to-end bet or actual result settlement was claimed. Mobile Safari rendering, touch behavior, physical iPhone Home Screen install, cookie persistence between Safari/PWA contexts, HTTPS delivery and production scheduled uptime require deployment/device checks. Service workers cache only the application shell, never account APIs or prices; betting requires connectivity. Charts expose focusable points, but physical touch interaction needs verification.

## Parlays (hosted v1.2.0)

Choose a moneyline, tap **Add selection to parlay**, then choose another game. Review the persistent on-page parlay tray to remove picks, set one stake and place 2–8 legs. Picks remain while changing leagues within the open page; an unplaced slip is not a server-saved wager. The usual single-bet button remains available. The optional original Node edition remains single-only and hides the hosted parlay action.

Only one selection per distinct event is permitted. Same-game parlays/correlated selections are not offered. PaperBet multiplies the genuine published decimal single-leg prices; this is its virtual practice payout, not a claim that any bookmaker offers that exact parlay price. Every leg is re-fetched at placement; a changed leg requires explicit acceptance of the updated ticket. Closed/unavailable legs reject the ticket without a debit. One atomic debit covers the full ticket; request IDs deduplicate the whole ticket.

Each accepted leg stores its original event ID, league, period, selection, price and market snapshot in durable `bet_legs`. Any losing leg loses the ticket immediately. All remaining legs must finish before a win pays; voids count at 1.00, and all-void refunds the stake. Unknown/postponed/ambiguous results stay unresolved. Payout is rounded once at the ticket level. The existing background updater fetches actual results per leg, saves progress and pays the parent ticket once; it also recovers an interruption between saving the last final leg and aggregating its ticket. Archived-session returns stay archived. My Bets and JSON export include per-leg statuses.

Eighteen automated tests pass, including independent parlay wins/losses, partial/ambiguous results, one/all voids, invalid same-game picks, atomic overspend rejection, duplicate placement/payouts, archived-session credit, crash recovery, rechecked prices and per-leg background polling. Production acceptance and remaining physical-browser verification are recorded in `docs/PARLAY_DELIVERY.md`.
