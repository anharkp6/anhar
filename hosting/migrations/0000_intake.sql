CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  service TEXT NOT NULL,
  details TEXT NOT NULL,
  source TEXT NOT NULL,
  medium TEXT NOT NULL,
  campaign TEXT NOT NULL,
  view_id TEXT
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS page_views (
  id TEXT PRIMARY KEY,
  session TEXT NOT NULL,
  received_at TEXT NOT NULL,
  site TEXT NOT NULL,
  page TEXT NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS inquiries_view_id ON inquiries (view_id);
