CREATE TABLE IF NOT EXISTS Task26PreviewDiagnostic (
 id TEXT PRIMARY KEY NOT NULL,
 created_at INTEGER NOT NULL,
 stage TEXT NOT NULL,
 category TEXT NOT NULL,
 http_status INTEGER,
 claim_name TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS task26_preview_diagnostic_expiry ON Task26PreviewDiagnostic(created_at);
