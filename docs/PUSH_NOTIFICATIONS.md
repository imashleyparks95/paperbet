# PaperBet push notifications (v1.5.0)

Enable from Settings → Bet notifications. On iPhone/iPad use iOS/iPadOS 16.4+ and open the app installed with Safari → Share → Add to Home Screen. The browser permission request is made from an explicit tap. Each device subscribes separately; Turn off on this device deletes that subscription and its queued messages. Unsupported browsers, denied permissions and unconfigured servers have visible states. No account or paid notification service is added.

## Messages

Each settled wager (single or complete parlay) gets one distinct message/tag:

- Loss: “Bet settled - your wager of $20.00 with odds of +150 has settled as a loss.”
- Win: “Bet settled - your wager of $20.00 with odds of +150 has settled as a win! Winnings: $30.00 profit · Total return: $50.00”. The title uses a green circle. OS notification text colours cannot be controlled by this website; profit and return are green inside My Bets.
- Void: stake refunded, explicitly described as void.
- Starting soon: “Bet starting soon - your wager of $20.00 with odds of +150 is about to start soon.” Scheduled from the saved first-event start on each ticket, not one alert per leg. Targets the 15-minute window. If enabled after placing a future wager, its reminder is also queued. Already started/settled tickets are suppressed and reminder TTL ends at kickoff.

The user enables lock-screen disclosure of stake, odds and outcome; Settings says this explicitly. Tapping opens the existing private site at /#bets. No bankroll or payout is changed by notification delivery.

## Server operation

`push.js` uses RFC 8291 aes128gcm encryption (ECDH P-256/HKDF/AES-GCM) and RFC 8292 VAPID ES256. Subscription endpoints and encryption keys are stored in the existing database, scoped to authenticated user ID. Only recognised HTTPS browser push-service hosts are accepted; redirects are rejected. A device subscribed under a different session cannot be claimed by another user.

0003_push.sql adds subscription/outbox tables and settlement/placement triggers, without changing historical bets, balances or transactions. Settlement queue insertion is atomic with the terminal status change. Retries do not enqueue duplicates. There is no settlement-notification backfill for results settled before enabling. Queued reminders and settlements have separate unique keys. Failed pushes retry with backoff; 404/410 subscriptions are removed. Delivery claims an endpoint lease. Push is at least once across a crash between remote acceptance and database acknowledgement; stable per-instance notification tags coalesce retries. OS delivery is never guaranteed (permission, connectivity, Focus and expiry can intervene).

Existing foreground and background settlement entry points drain the queue, including the installed PaperBet plugin. No separate web page must stay open for background checks. The existing hosted scheduler is hourly; foreground state checks are each minute. Therefore **precise 15-minute reminders while the app is closed are not guaranteed and may be missed on the hourly schedule**. A reliable minute-level external cron/queue integration would be needed for that stronger guarantee. Never present browser timers or the hourly job as exact background scheduling.

## Configuration and deployment

Hosted runtime secrets are configured with Sites, not committed: PUSH_PUBLIC_KEY (base64url raw 65-byte P-256 public key), PUSH_PRIVATE_JWK (JSON private EC JWK), PUSH_SUBJECT (HTTPS contact origin). The public key is intentionally returned in authenticated app state for PushManager.subscribe; the private key remains server-only. Preserve the VAPID key pair across redeployments. Changing it requires resubscribing devices. Standalone Node uses the same environment variables and schema; its existing server settlement timer drains the outbox.

The deployment archive includes .openai/hosting.json, dist/server/index.js, and migrations 0000 through 0003 plus the updated drizzle journal. Deploy to the existing private PaperBet Site and existing D1. Do not create a new project, database or identity. The Node packager includes push.js; Worker bundling includes it before consumers. PWA shell v1.5.0 activates the updated push handler.

103 tests pass, including independent Node cryptographic decryption of the RFC payload and VAPID verification, per-wager copy/tags, outbox isolation, retries/expired endpoints, first-event reminders and suppression after kickoff, service-worker display/click behaviour and the D1 ownership/migration/trigger route. Both builds pass. Actual Safari/iPhone push permission and lock-screen delivery must be verified on a physical device after enabling.
