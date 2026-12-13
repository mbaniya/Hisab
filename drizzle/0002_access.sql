CREATE TABLE IF NOT EXISTS shop_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  tax_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','staff')),
  permissions TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  identity TEXT UNIQUE,
  verifier TEXT,
  temporary INTEGER NOT NULL DEFAULT 0,
  expires INTEGER,
  version INTEGER NOT NULL DEFAULT 1,
  created TEXT NOT NULL,
  CHECK (role <> 'owner' OR (enabled = 1 AND id = 'owner'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY,
  actor TEXT NOT NULL,
  event TEXT NOT NULL,
  subject TEXT NOT NULL,
  at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS activity_time ON activity(at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS journal_day ON journal(json_extract(entry,'$.date'));
