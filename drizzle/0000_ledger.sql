CREATE TABLE IF NOT EXISTS shop (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL,
  catalog TEXT NOT NULL,
  samples TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS journal (
  revision INTEGER PRIMARY KEY,
  entry TEXT NOT NULL
);
