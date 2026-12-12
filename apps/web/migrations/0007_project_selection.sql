-- Settings belong to the saved source, not a user's invisible global defaults.
CREATE TABLE ProjectSelection (
 project_id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 selection_json TEXT NOT NULL CHECK(json_valid(selection_json) AND length(selection_json)<=4096),
 preset_version TEXT NOT NULL CHECK(length(preset_version)<=40),
 revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 2147483647),
 updated_at INTEGER NOT NULL CHECK(updated_at>=0),
 FOREIGN KEY(project_id,user_id) REFERENCES Project(id,user_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX project_selection_owner ON ProjectSelection(user_id,project_id);
