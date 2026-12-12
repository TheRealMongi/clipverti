-- A saved project owns one immutable completion manifest and trusted source-check evidence.
CREATE UNIQUE INDEX upload_owner_identity ON UploadSession(id,user_id);
CREATE TABLE ProjectUpload (
 project_id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 upload_id TEXT NOT NULL UNIQUE,
 parts_json TEXT NOT NULL CHECK(json_valid(parts_json) AND length(parts_json)<=32768),
 parts_hash TEXT NOT NULL CHECK(length(parts_hash)=64),
 state TEXT NOT NULL CHECK(state IN ('waiting','committing','checking','ready','rejected','unconfirmed')),
 lease_token TEXT,
 lease_until INTEGER NOT NULL DEFAULT 0 CHECK(lease_until>=0),
 commit_attempted INTEGER NOT NULL DEFAULT 0 CHECK(commit_attempted IN (0,1)),
 probe_attempted INTEGER NOT NULL DEFAULT 0 CHECK(probe_attempted IN (0,1)),
 measured_size INTEGER CHECK(measured_size>0),
 source_etag TEXT,
 metadata_json TEXT CHECK(metadata_json IS NULL OR json_valid(metadata_json)),
 failure_reason TEXT CHECK(failure_reason IS NULL OR failure_reason IN ('invalid_video','too_large','too_long','changed','unavailable')),
 updated_at INTEGER NOT NULL CHECK(updated_at>=0),
 FOREIGN KEY(project_id,user_id) REFERENCES Project(id,user_id) ON DELETE CASCADE,
 FOREIGN KEY(upload_id,user_id) REFERENCES UploadSession(id,user_id) ON DELETE CASCADE,
 CHECK(project_id=upload_id),
 CHECK(state!='ready' OR (metadata_json IS NOT NULL AND source_etag IS NOT NULL AND measured_size<=5000000000))
) STRICT;
CREATE INDEX project_upload_owner ON ProjectUpload(user_id,project_id);
CREATE INDEX project_upload_work ON ProjectUpload(state,lease_until,updated_at);
