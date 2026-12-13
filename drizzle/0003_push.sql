
CREATE TABLE IF NOT EXISTS push_subscriptions(endpoint TEXT PRIMARY KEY,user_id TEXT NOT NULL,created_at INTEGER NOT NULL,p256dh TEXT NOT NULL,auth TEXT NOT NULL,lease_until INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS push_user ON push_subscriptions(user_id);
CREATE TABLE IF NOT EXISTS push_outbox(endpoint TEXT NOT NULL REFERENCES push_subscriptions(endpoint) ON DELETE CASCADE,bet_id TEXT NOT NULL,settled_at INTEGER NOT NULL,kind TEXT NOT NULL DEFAULT 'settlement',attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0,sent_at INTEGER,PRIMARY KEY(endpoint,bet_id,settled_at,kind));
CREATE TRIGGER IF NOT EXISTS push_on_settlement AFTER UPDATE OF status ON bets
WHEN NEW.status IN ('won','lost','void') AND OLD.status NOT IN ('won','lost','void') AND NEW.settled_at IS NOT NULL
BEGIN
 INSERT OR IGNORE INTO push_outbox(endpoint,bet_id,settled_at) SELECT endpoint,NEW.id,NEW.settled_at FROM push_subscriptions WHERE user_id=NEW.user_id AND created_at<=NEW.settled_at;
END;
CREATE TRIGGER IF NOT EXISTS push_on_placed AFTER INSERT ON bets
WHEN NEW.status='open' AND NEW.start>NEW.placed_at
BEGIN
 INSERT OR IGNORE INTO push_outbox(endpoint,bet_id,settled_at,kind,next_attempt) SELECT endpoint,NEW.id,NEW.start,'starting',MAX(NEW.placed_at,NEW.start-900000) FROM push_subscriptions WHERE user_id=NEW.user_id;
END;
