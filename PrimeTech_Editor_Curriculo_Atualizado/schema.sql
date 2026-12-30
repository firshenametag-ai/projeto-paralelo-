CREATE TABLE IF NOT EXISTS resumes (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  photo_key TEXT,
  original_payload TEXT,
  original_photo_key TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_resumes_expires_at ON resumes (expires_at);
