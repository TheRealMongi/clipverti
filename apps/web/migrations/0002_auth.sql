CREATE TABLE AuthChallenge (
 id TEXT PRIMARY KEY NOT NULL,
 email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 code_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 attempt_nonce TEXT,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 consumed INTEGER NOT NULL DEFAULT 0 CHECK(consumed IN (0,1))
) STRICT;
CREATE INDEX auth_challenge_expiry ON AuthChallenge(expires_at);
CREATE TABLE AuthSession (
 token_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES User(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX auth_session_owner ON AuthSession(user_id);
CREATE INDEX auth_session_expiry ON AuthSession(expires_at);
CREATE TABLE AuthRateLimit (
 key TEXT PRIMARY KEY NOT NULL,
 count INTEGER NOT NULL CHECK(count>0),
 expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX auth_rate_expiry ON AuthRateLimit(expires_at);
