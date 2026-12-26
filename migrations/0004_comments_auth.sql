CREATE TABLE IF NOT EXISTS comments_admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  username TEXT NOT NULL,
  salt TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  password_hash TEXT NOT NULL,
  session_hash TEXT,
  session_expires_at INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_until INTEGER NOT NULL DEFAULT 0
);
