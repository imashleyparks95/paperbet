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

# Current navigation update: PaperBet v1.3.8

Adds the active-session available virtual balance above the existing four bottom tabs on every section. It uses state.session.balance and updates through existing server refreshes; archived-session filters do not change its meaning. Shared navigation-height CSS offsets the quick slip and drawer above the new row, respecting safe-area insets. All 64 tests and both builds pass. No migration, ledger change, source/account change or additional balance polling. Prior release details below are historical; physical iPhone verification remains outstanding.

---

# Historical filter patch: PaperBet v1.3.7

Open now includes open, live and unresolved wagers, including live parlays. Live is still independently filterable, Settled remains won/lost/void only, and All Bets remains unfiltered. This changes only presentation, not stored statuses or settlement. All 64 tests and both builds pass. No migration or reset. Keep the current existing private Site, D1 and scheduler; older release notes below are historical.

---

# Historical safe-area patch: PaperBet v1.3.6

Adds a top buffer based on safe-area-inset-top plus 12px, with a 44px minimum inset fallback for small installed PWAs. Sticky dates and dialog maximum heights respect the protected top region. The background strip is noninteractive. App/PWA assets are versioned 1.3.6. All 64 tests and both builds pass, but physical Home Screen/status-bar verification remains outstanding. No migrations, ledger changes or replacement project. Prior release notes below are historical.

---

# Historical layout patch: PaperBet v1.3.5

The older `.soccer-teams>div>span{flex:1}` rule accidentally stretched fallback crest spans into ovals and compressed team names/forms. It is removed. Team rows now use a fixed 25px crest grid column, flexible name/form column and independent score column, with identical fixed bounds for images and initials. Narrow screens hide only the redundant form-direction caption; newest-result underlining remains. No data, betting or settlement behavior changed, and no migration is needed. All 64 tests and both builds pass. Browser preview infrastructure is unavailable, so physical Safari rendering remains unverified. Keep using the same existing private Site, D1 and hourly settlement integration. Older release details below are historical.

---

# Historical update: PaperBet v1.3.4

Current main adds real soccer recent-form W/D/L badges below both teams (oldest left, newest underlined on the right), explicit Home/Away labels on fixture cards, compact and expanded slips, and saved bet matchups. Neutral venues remain explicit. Raw ESPN form direction was verified against dated Coventry/Ipswich result records; evidence is in docs/team-form-observation-v1.3.4.json. Missing form stays unavailable, and no extra browsing requests are added. This is a current feed snapshot, not a historical pre-kickoff reconstruction.

64 tests and both builds pass; use build:worker last for the existing owner-private Sites project appgprj_6ae649c281f88191908046279dd1e693. No migration, reset, accepted-price change or settlement-rule change is required. Prior release details below are historical. Verify actual iPhone rendering separately; no physical-device certification is claimed.

---

# Historical update: PaperBet v1.3.3

Current main adds seven verified ESPN soccer competitions, bringing the featured total to 27: Turkish Süper Lig (`tur.1`), Portuguese Primeira Liga / Liga Portugal Betclic (`por.1`), Dutch Eredivisie (`ned.1`), DFB-Pokal (`ger.dfb_pokal`), Coppa Italia (`ita.coppa_italia`), Supercoppa Italiana (`ita.super_cup`) and Coupe de France (`fra.coupe_de_france`). Existing competitions are not duplicated. The original 20 keep their priority. Six five-competition batches now include all 27; loading counters derive from the returned catalogue.

58 tests and both builds pass. Endpoint identity evidence is in docs/league-expansion-v1.3.3.json; fixture availability and odds vary by date. Preserve the current quick slip, accepted 2-goal practice rules, regulation-only settlement, owner-private Sites project appgprj_6ae649c281f88191908046279dd1e693, D1 records and hourly plugin integration. No migration is needed. Build the hosted Worker last. Older SHA/version records below are historical, not the current release. Physical iPhone verification remains outstanding.

---

# Historical update: PaperBet v1.3.2

The current `main` update replaces separate single/parlay modals with one compact bottom slip: first selection is a single; additional games update leg count and odds; tapping the summary expands every leg and price. The wager field and Place Bet action are directly accessible. Existing real-price checks, changed-price confirmation and idempotent ledger are preserved.

New soccer team picks explicitly opt into a stored 2-goal lead **practice** rule. This is verified from the final regulation-time ESPN goal timeline, not an immediate live payout and not a claim of bet365-sourced odds. Old wagers retain their original rules, draws do not receive the promotion, and unverifiable lead histories remain unresolved. Settled results show scores and payout reasons, including per-parlay-leg results. No D1 migration, user-data reset or replacement project is part of this update.

Run `npm test`, `npm run build`, then `npm run build:worker` last. Continue using Sites project `appgprj_6ae649c281f88191908046279dd1e693`, owner-private access, the existing D1 binding and hourly MCP settlement. The older SHA/deployment evidence below is historical. Check `package.json` and current `main` for the v1.3.2 release; see `docs/QUICK_SLIP.md` for verification limits and rule details.

---

# Historical v1.3.1 maintenance update

Current application version is **1.3.1** on `main`. This fixes the Cloudflare cross-request-promise failure by making Worker providers request-local. It adds Home's local-day all-sports order (Soccer, Football, Basketball, Hockey, Baseball), cache-bypassing Refresh games, explicit Reload page and versioned/revalidated PWA shell assets. Forty automated tests pass. The same Sites project, owner-private URL, D1 data and hourly MCP settlement integration are retained. No migrations or live ledger edits were made. Verify overlapping/canceled date loads in production and the physical iPhone UI; do not rely only on a single sequential probe.

The v1.3.0 SHA, deployment IDs and evidence below are **historical**, not the v1.3.1 release identity. For current deployment, build and publish the current tested `main` commit to the same existing project, with `npm run build:worker` last. Never deploy a stale Node artifact or recreate storage.

---

# Historical v1.3.0 Work Mode handoff

## Exact release and destination

- Repository: https://github.com/imashleyparks95/paperbet
- Branch: `main`
- **Tested and deployed application release SHA: `97795768e438b62957386fb3000fa0ef8db0afc6`**
- Implementation parent: `25c3b72`; the release merge retains both the existing GitHub and Sites source histories. No history was force-replaced.
- This handoff and post-deployment evidence are a follow-up documentation commit on `main`. They do not change the released runtime. The exact SHA above deliberately identifies the application release, rather than attempting an impossible self-referential hash of this file.
- Existing Sites project: `appgprj_6ae649c281f88191908046279dd1e693`
- Existing URL: https://paperbet-parks.diladiop.chatgpt.site
- Published saved version: `appgprj_6ae649c281f88191908046279dd1e693~appgver_0c92972c6ac8819183c27e3e43252142` (Sites history version 5; app version 1.3.0).
- Successful deployment: `appgdep_6b0d0d8cd1ec8191934230ea9e6aea26`
- Owner-private access and existing `DB` D1 binding preserved. **Do not create another project or database.**
- Hourly automation `Automation_d11c912376d4819185e1605027666626` remains enabled. Installed MCP endpoint `/mcp` and the `settle_paperbet`/`paperbet_health` tool names are unchanged.

## Current state

**Already published successfully to the existing URL.** A private read-only production probe verified `/api/health` reports 1.3.0, all four soccer batches cover the 20 competitions in priority order, and the native PWA assets include the v1.3.0 cache revision. December 1 had 11 genuine fixtures in two competitions, including ten Copa del Rey fixtures without prices that stayed visible/locked. The published response identified DraftKings for the one available complete moneyline. No live practice bets, fake fixtures or result overrides were created for this update.

Exact before/after D1 readbacks showed **all rows unchanged** in sessions (17), bets (5), bet_legs (16) and transactions (27). No migration was added or altered. Historical MLS settlement mappings remain. Existing preferences, sessions, journals, accepted prices, active parlays and source records were not reset. `docs/data-preservation-v1.3.0.json` contains counts and comparison outcomes, never private row contents.

After deployment, the installed PaperBet plugin successfully ran settlement and read back persisted health with checkedAt `1796017587231`, zero due events, zero remaining and no error. Access policy revision 1 still permits only the owner, and the original hourly task remains enabled. This verifies access/compatibility now, not future scheduler uptime or a new future-match payout.

## Changes

- Soccer-only daily match centre; no league dropdown for Soccer. Other sports keep their original league flow.
- Previous/next day, weekday/date, native calendar and Today, initialized from the device's local date. Past and future dates, including at least seven ahead, subject to genuine feed coverage.
- Twenty featured competitions in exact required priority; Champions League first whenever present. Fixture sorting by local kickoff, home above away, empty groups hidden, feed-provided identifying logos/crests plus flags and initial fallbacks.
- Scheduled fixtures with missing prices remain listed. Home/Draw/Away are disabled unless a complete genuine pregame market exists. Live and completed fixtures are visible but never wagerable.
- Two progressive five-competition batches at a time, four-request upstream limit, per-date timezone windows, shared Worker cache plus bounded memory cache, duplicate coalescing, independent errors and stale-response protection.
- Bookmaker pinning during fresh rechecks. Complete explicitly identified bet365 quotes would be preferred if present; otherwise existing ESPN source retained. Accepted prices stay immutable and changes require acceptance.
- Soccer regulation settlement includes stoppage time and excludes extra time/penalties in every competition. Verified ESPN ordered half-score `displayValue` arrays and final AET statuses are supported. Missing/ambiguous halves stay unresolved.
- Worker and standalone Node share the provider/date logic. Standalone Node now supports persistent distinct-game parlays too.
- PWA cache `paperbet-shell-v1.3.0`; offline shell only, never cached balances or odds.

## Verified competition identifiers

All were queried on November 30, 2026 and returned HTTP 200 with the expected ESPN league metadata. **Verified endpoint identity is not a guarantee of fixtures, odds or authoritative results on every date.** Full responses are summarized in `docs/soccer-coverage-v1.3.0.json`.

| Priority | Competition | ESPN slug |
|---|---|---|
| 1 | UEFA Champions League | `uefa.champions` |
| 2 | English Premier League | `eng.1` |
| 3 | Spanish La Liga | `esp.1` |
| 4 | Italian Serie A | `ita.1` |
| 5 | German Bundesliga | `ger.1` |
| 6 | French Ligue 1 | `fra.1` |
| 7 | EFL Championship | `eng.2` |
| 8 | UEFA Europa League | `uefa.europa` |
| 9 | UEFA Conference League | `uefa.europa.conf` |
| 10 | FA Cup | `eng.fa` |
| 11 | EFL Cup (Carabao Cup) | `eng.league_cup` |
| 12 | Copa del Rey | `esp.copa_del_rey` |
| 13 | FIFA World Cup | `fifa.world` |
| 14 | UEFA European Championship | `uefa.euro` |
| 15 | FIFA Club World Cup | `fifa.cwc` |
| 16 | UEFA Nations League | `uefa.nations` |
| 17 | Copa América | `conmebol.america` |
| 18 | CONCACAF Gold Cup | `concacaf.gold` |
| 19 | FA Community Shield | `eng.charity` |
| 20 | UEFA Super Cup | `uefa.super_cup` |

## Odds investigation

No qualifying reliable, legitimate, completely free bet365 odds source without accounts, subscriptions or API keys was verified. Sampled current ESPN soccer feeds identified **DraftKings**, while US sports identified **Draft Kings**. No sampled feed contained bet365. This does not prove ESPN could never include bet365 elsewhere. No bookmaker scraping, bypass or paid service was added. Source observations and primary terms links are in `docs/BET365_FINDINGS.md`. Feed and trademark asset availability do not establish redistribution rights; retain this private usage context. Retrieval time is not a certified sportsbook publication timestamp.

## Tests and limitations

- **35 automated tests passed**, including original financial tests, D1 atomicity/persistence, new competition singles/parlays, price rechecks and changed-price acceptance, idempotent payouts, regulation-only knockout results, null/absent odds, empty dates, exact priority, DST/UTC+14/-11 date bounds, partial failures, caching/concurrency and actual client rapid-date-switch behavior.
- Both `npm run build` and `npm run build:worker` passed; final `node --check dist/server/index.js` and whitespace checks passed.
- Read-only built-Worker live probe: November 29, 21 genuine fixtures across six competitions; December 1, 11 across two. Zero database calls. See `docs/worker-soccer-live-v1.3.0.json`.
- Private deployed API/assets checked; see `docs/hosted-soccer-v1.3.0.json`.
- No Sites preview daemon/`cua_repl.js` is available in this environment. **Real browser/mobile rendering, physical iPhone touch/calendar, Home Screen installation/update and Safari/PWA identity persistence remain unverified.** Automated UI checks do not certify those.
- Existing non-soccer API and placement tests remain passing; no new real wagers were created to demonstrate them.
- Public ESPN feeds and scheduler have no guaranteed SLA. Missing prices stay locked, missing regulation results unresolved. No live betting was added.

## Correct build/artifact and redeployment

The existing release is already live; **do not redeploy solely to perform verification**. If rollback/redeployment is required, reuse the exact saved version above with the owner-private deployment tool. Preserve the current URL, project, binding, secrets, hourly schedule and plugin contracts.

To rebuild the release in an isolated checkout/worktree at the exact SHA (preserve any other work):

```
npm test
npm run build
npm run build:worker
node --check dist/server/index.js
tar -cf /tmp/paperbet-v1.3.0-worker.tar .openai/hosting.json dist/server/index.js drizzle/0000_ledger.sql drizzle/0001_atomic.sql drizzle/0002_parlays.sql drizzle/meta/_journal.json
```

`build` produces the standalone Node artifact and `build:worker` replaces `dist/` with the correct hosted Worker artifact; **Worker build must run last**. The tar must retain the `dist/server/index.js` path, not strip it to `server/index.js`. An initial archive with the stripped path was rejected before publication; this was corrected and the valid artifact deployed successfully.

Delivered local artifact: `/workspace/paperbet-v1.3.0-worker.tar`.

- Archive SHA256: `50d5b25a459b933bb756b1d1d0c82dbcb7fc5ffea08149579be9ce093eee6cfa` (tar timestamps can differ when rebuilt).
- Deterministic Worker file SHA256: `f825413bc70cdc4311d89ab8fa6a8a725c2b4f921f25913026c4af6f0c24354b`.

For a source-based new publication, sync the tested commit to this existing Site's source repository before saving/deploying that exact SHA. Keep both source histories; never force-replace the project. Preserve `.openai/hosting.json`. Use the owner-private operation and keep the archive unchanged until saving succeeds. Runtime credentials belong in Sites, never source or prompts. No new D1 migration is necessary.

## Copy-ready Work Mode prompt

> Continue PaperBet v1.3.0 in imashleyparks95/paperbet on main. Read WORK_MODE_HANDOFF.md first. Tested/deployed release: 97795768e438b62957386fb3000fa0ef8db0afc6. Verify the already-live Soccer Match Centre on https://paperbet-parks.diladiop.chatgpt.site, especially iPhone layout, native date picker, rapid date navigation, locked fixtures, singles, cross-competition parlays and PWA updates. Preserve Sites project appgprj_6ae649c281f88191908046279dd1e693, its existing D1 data, owner-private access, hourly settlement and installed plugin. Do not rebuild the app, create a replacement project/database, touch Little Big Arcade, invent data or add paid/key-required feeds. No redeployment is needed just for verification. If fixes require deployment, use the correct Worker artifact and existing project; commit and push fixes, preserve user records, verify the result and report remaining physical-device limits.
