CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread TEXT NOT NULL,
  nickname TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  reply TEXT,
  reply_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_comments_thread ON comments(thread, pinned DESC, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_comments_recent ON comments(created_at DESC, id DESC);
