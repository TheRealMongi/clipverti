-- Time values are UTC Unix milliseconds; credits are integer source seconds.
-- Costs are integer USD microdollars, avoiding floating point ledger arithmetic.
CREATE TABLE User (
 id TEXT PRIMARY KEY NOT NULL,
 email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 created_at INTEGER NOT NULL CHECK(created_at >= 0)
) STRICT;
CREATE TABLE Project (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES User(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 source_file_ref TEXT,
 duration_ms INTEGER CHECK(duration_ms > 0),
 status TEXT NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','ready','processing','complete','failed')),
 created_at INTEGER NOT NULL CHECK(created_at >= 0),
 UNIQUE(id,user_id)
) STRICT;
CREATE INDEX project_owner ON Project(user_id,created_at);
CREATE TABLE Clip (
 id TEXT PRIMARY KEY NOT NULL,
 project_id TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
 start_ms INTEGER NOT NULL CHECK(start_ms >= 0),
 end_ms INTEGER NOT NULL CHECK(end_ms > start_ms),
 hook_line TEXT NOT NULL,
 rank INTEGER NOT NULL CHECK(rank > 0),
 status TEXT NOT NULL DEFAULT 'suggested' CHECK(status IN ('suggested','kept','removed')),
 caption_data TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(caption_data)),
 audio_choice TEXT NOT NULL DEFAULT 'original' CHECK(audio_choice IN ('original','muted','library','uploaded','recorded'))
) STRICT;
CREATE INDEX clip_project ON Clip(project_id,rank);
CREATE TABLE Job (
 id TEXT PRIMARY KEY NOT NULL,
 project_id TEXT NOT NULL REFERENCES Project(id) ON DELETE CASCADE,
 stage TEXT NOT NULL CHECK(stage IN ('ingest','transcription','analysis','selection','reframing','captions','rendering')),
 status TEXT NOT NULL CHECK(status IN ('queued','running','complete','failed')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
 idempotency_key TEXT NOT NULL UNIQUE,
 cost_usd_micros INTEGER CHECK(cost_usd_micros >= 0),
 transcription_ms INTEGER CHECK(transcription_ms >= 0),
 gpu_ms INTEGER CHECK(gpu_ms >= 0),
 render_ms INTEGER CHECK(render_ms >= 0),
 created_at INTEGER NOT NULL CHECK(created_at >= 0)
) STRICT;
CREATE INDEX job_project ON Job(project_id,stage,status);
CREATE TABLE CreditLedger (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES User(id) ON DELETE CASCADE,
 type TEXT NOT NULL CHECK(type IN ('purchase','spend','refund','trial')),
 amount INTEGER NOT NULL CHECK((type='spend' AND amount<0) OR (type!='spend' AND amount>0)),
 reference TEXT NOT NULL,
 created_at INTEGER NOT NULL CHECK(created_at >= 0),
 UNIQUE(user_id,type,reference)
) STRICT;
CREATE INDEX ledger_owner ON CreditLedger(user_id);
CREATE VIEW CreditBalance AS
 SELECT u.id AS user_id,COALESCE(SUM(l.amount),0) AS balance
 FROM User u LEFT JOIN CreditLedger l ON l.user_id=u.id GROUP BY u.id;
CREATE TRIGGER ledger_no_update BEFORE UPDATE ON CreditLedger
 BEGIN SELECT RAISE(ABORT,'CreditLedger is append-only'); END;
-- Permit user deletion cascade; disallow deleting entries of existing accounts.
CREATE TRIGGER ledger_no_delete BEFORE DELETE ON CreditLedger
 WHEN EXISTS(SELECT 1 FROM User WHERE id=OLD.user_id)
 BEGIN SELECT RAISE(ABORT,'CreditLedger is append-only'); END;
CREATE TABLE ConsentRecord (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES User(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL,
 wording_version TEXT NOT NULL CHECK(length(wording_version)>0),
 recorded_at INTEGER NOT NULL CHECK(recorded_at >= 0),
 FOREIGN KEY(project_id,user_id) REFERENCES Project(id,user_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX consent_owner_project ON ConsentRecord(user_id,project_id);
