-- Only aggregate counters. No log of requests, identifiers or visit timestamps.
CREATE TABLE IF NOT EXISTS traffic_settings (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  start TEXT NOT NULL,
  retention INTEGER NOT NULL CHECK(retention IN (7,30,90)),
  cleaned TEXT NOT NULL
);
INSERT OR IGNORE INTO traffic_settings VALUES(1,date('now','+8 hours'),90,date('now','+8 hours'));
CREATE TABLE IF NOT EXISTS traffic_daily (
  day TEXT NOT NULL,
  site TEXT NOT NULL CHECK(site IN ('cf','gh')),
  id TEXT NOT NULL,
  source TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  d25 INTEGER NOT NULL DEFAULT 0, d50 INTEGER NOT NULL DEFAULT 0,
  d75 INTEGER NOT NULL DEFAULT 0, d90 INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0,
  after INTEGER NOT NULL DEFAULT 0, github INTEGER NOT NULL DEFAULT 0,
  video INTEGER NOT NULL DEFAULT 0, download INTEGER NOT NULL DEFAULT 0,
  empty INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,site,id,source)
) WITHOUT ROWID;

-- Clean at the first write of each new Shanghai day, including an UPSERT.
CREATE TRIGGER IF NOT EXISTS traffic_rollover BEFORE INSERT ON traffic_daily
WHEN NEW.day > (SELECT cleaned FROM traffic_settings WHERE singleton=1)
BEGIN
  DELETE FROM traffic_daily WHERE day < date(NEW.day, (SELECT 1-retention FROM traffic_settings WHERE singleton=1) || ' days');
  UPDATE traffic_settings SET cleaned=NEW.day WHERE singleton=1;
END;
CREATE TRIGGER IF NOT EXISTS traffic_shorten AFTER UPDATE OF retention ON traffic_settings
WHEN NEW.retention < OLD.retention
BEGIN
  DELETE FROM traffic_daily WHERE day < date('now','+8 hours',(1-NEW.retention) || ' days');
END;
