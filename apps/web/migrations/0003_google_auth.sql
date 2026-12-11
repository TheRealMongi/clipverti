CREATE TABLE GoogleOAuthState (
 state_hash TEXT PRIMARY KEY NOT NULL,
 nonce_hash TEXT NOT NULL,
 pkce_ciphertext TEXT NOT NULL,
 user_id TEXT REFERENCES User(id) ON DELETE CASCADE,
 session_hash TEXT,
 expires_at INTEGER NOT NULL,
 CHECK((user_id IS NULL AND session_hash IS NULL) OR (user_id IS NOT NULL AND session_hash IS NOT NULL))
) STRICT;
CREATE INDEX google_state_expiry ON GoogleOAuthState(expires_at);
CREATE INDEX google_state_owner ON GoogleOAuthState(user_id);
CREATE TABLE GoogleIdentity (
 subject TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL UNIQUE REFERENCES User(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL
) STRICT;
