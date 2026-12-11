-- Owner-approved interim archive; no email/media and no cascading references.
CREATE TABLE ConsentArchive (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 project_id TEXT NOT NULL,
 wording_version TEXT NOT NULL,
 recorded_at INTEGER NOT NULL
) STRICT;
CREATE TRIGGER consent_preserve_before_delete BEFORE DELETE ON ConsentRecord
BEGIN
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM ConsentArchive a WHERE a.id=OLD.id AND
  (a.user_id!=OLD.user_id OR a.project_id!=OLD.project_id OR
   a.wording_version!=OLD.wording_version OR a.recorded_at!=OLD.recorded_at)
 ) THEN RAISE(ABORT,'Consent preservation conflict') END;
 INSERT OR IGNORE INTO ConsentArchive VALUES(OLD.id,OLD.user_id,OLD.project_id,OLD.wording_version,OLD.recorded_at);
END;
CREATE TRIGGER consent_no_update BEFORE UPDATE ON ConsentRecord
 BEGIN SELECT RAISE(ABORT,'ConsentRecord is immutable'); END;
CREATE TRIGGER archive_no_update BEFORE UPDATE ON ConsentArchive
 BEGIN SELECT RAISE(ABORT,'ConsentArchive is immutable'); END;
CREATE TRIGGER archive_no_delete BEFORE DELETE ON ConsentArchive
 BEGIN SELECT RAISE(ABORT,'ConsentArchive retention policy required'); END;
-- Operational progress survives User deletion; completed receipts have no user/session reference.
CREATE TABLE AccountDeletion (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT UNIQUE,
 initiating_session_hash TEXT,
 resume_hash TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('pending','clearing','complete')),
 requested_at INTEGER NOT NULL,
 completed_at INTEGER,
 lease_token TEXT,
 lease_until INTEGER NOT NULL DEFAULT 0,
 last_error TEXT CHECK(last_error IN ('storage','database')),
 CHECK((status='complete' AND user_id IS NULL AND initiating_session_hash IS NULL AND completed_at IS NOT NULL)
 OR (status!='complete' AND user_id IS NOT NULL AND initiating_session_hash IS NOT NULL AND completed_at IS NULL))
) STRICT;
CREATE INDEX deletion_pending ON AccountDeletion(status,lease_until,requested_at);
CREATE INDEX deletion_receipt_expiry ON AccountDeletion(completed_at);
