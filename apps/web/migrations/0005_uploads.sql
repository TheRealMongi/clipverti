-- A staging upload owns a future project namespace; no project/job/credits yet.
CREATE TABLE UploadSession (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES User(id) ON DELETE CASCADE,
 request_id TEXT NOT NULL,
 file_name TEXT NOT NULL,
 size_bytes INTEGER NOT NULL CHECK(size_bytes>0 AND size_bytes<=5000000000),
 content_type TEXT NOT NULL CHECK(content_type IN ('video/mp4','video/quicktime')),
 object_key TEXT NOT NULL UNIQUE,
 upload_id TEXT,
 status TEXT NOT NULL CHECK(status IN ('initializing','ready','uncertain','aborted','complete')),
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 lease_until INTEGER NOT NULL,
 UNIQUE(user_id,request_id),
 CHECK(status!='ready' OR upload_id IS NOT NULL)
) STRICT;
CREATE INDEX upload_owner ON UploadSession(user_id,status,created_at);
