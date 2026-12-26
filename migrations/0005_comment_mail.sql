-- Only an encrypted account and SMTP authorization code persist in D1.
CREATE TABLE IF NOT EXISTS comments_mail (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  secret TEXT NOT NULL,
  last_test INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE comments ADD COLUMN mail_status TEXT;
