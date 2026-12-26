-- Short-lived, pseudonymous receipts. Deleting a comment does not reset its quota.
CREATE TABLE IF NOT EXISTS comment_limits (
  request_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  visitor TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  challenge TEXT NOT NULL UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_comment_limits_time ON comment_limits(created_at);
CREATE INDEX IF NOT EXISTS idx_comment_limits_visitor ON comment_limits(visitor, created_at);
