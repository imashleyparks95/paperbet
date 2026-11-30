# Odds-provider findings — v1.3.0

Investigated November 30, 2026. PaperBet continues using ESPN's key-free public scoreboard and summary feeds. It does **not** connect directly to bet365.

## Observations

All 20 requested soccer scoreboard identifiers returned HTTP 200 with matching league slug/name metadata. For November 30, the nonempty La Liga and Serie A responses explicitly identified **DraftKings**. Additional samples of NFL, NBA and NHL identified **Draft Kings**. Historical completed soccer samples often contain no odds at all. None of these samples contained bet365. This is a bounded observation, not a claim that ESPN never publishes another bookmaker in another region/date.

Exact URLs, dates, reported providers and complete-three-way observations are recorded in `soccer-coverage-v1.3.0.json` and `soccer-odds-investigation-v1.3.0.json`. Sources include:

- https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard?dates=20261130&limit=1000
- https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard?dates=20261130&limit=1000
- https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20261130&limit=1000

No reliable, legitimate, completely free bet365 feed without a subscription, account **or** API key was verified. Third-party products advertised as free commonly require an account/key, impose quotas or use paid subscriptions; public accessibility does not establish a licensed source. No such product was added. The investigation does not prove no qualifying product could ever exist.

bet365's published terms explicitly restrict automated extraction. No scraping, browser automation of bet365, hidden endpoint access, account creation or circumvention was attempted. Primary terms reviewed:

- https://help.bet365.es/s/en-es/terms-and-conditions?affiliate=365_03464990
- https://www.bet365partners.com/en/termsandconditions

## Implementation

Only real `odds[].moneyline` close prices are parsed. A bookmaker whose **published name** explicitly matches bet365 is preferred **only** when its Home/Draw/Away prices are all valid. Otherwise the existing complete ESPN quote is retained, with its true provider name. A partial bet365 quote never borrows the missing draw from a different bookmaker. Rechecking pins the original provider ID, rather than silently switching sources if another provider becomes preferred later.

Published odds are fetched again immediately before a single or every parlay leg is accepted. Browse caches are bypassed. Changed prices require explicit acceptance. Accepted price, market, original ESPN event/outcome IDs, source, bookmaker name/ID and retrieval time are stored in market snapshots. Existing historical rows are not rewritten.

ESPN does not guarantee sportsbook publication timestamps. The UI says **Retrieved**, not Updated, for these prices. Feed outages, schema changes, missing draws and rate limits result in locked/unavailable markets. The feed has no contracted SLA or license implied by public accessibility. Future public/commercial distribution still requires an appropriate rights review.
