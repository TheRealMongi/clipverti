import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Real SQLite exercises constraints, cascades and triggers rather than mocking SQL.
describe("initial database migration", () => {
  it("enforces ownership, ledger integrity, retry uniqueness and account cleanup", () => {
    const migration = fileURLToPath(
      new URL("../../migrations/0001_init.sql", import.meta.url),
    );
    const output = execFileSync("python3", [
      "-c",
      `import sqlite3,sys
c=sqlite3.connect(':memory:')
c.execute('PRAGMA foreign_keys=ON')
c.executescript(open(sys.argv[1]).read())
def rejects(sql):
 try: c.execute(sql)
 except sqlite3.IntegrityError: return
 raise AssertionError('Unexpected acceptance: '+sql)
c.execute("INSERT INTO User VALUES('a','a@example.com',0)")
c.execute("INSERT INTO User VALUES('b','b@example.com',0)")
c.execute("INSERT INTO Project VALUES('p','a','Title',NULL,NULL,'ready',0)")
rejects("INSERT INTO ConsentRecord VALUES('x','b','p','v1',0)")
c.execute("INSERT INTO ConsentRecord VALUES('c','a','p','v1',0)")
c.execute("INSERT INTO CreditLedger VALUES('l','a','purchase',60,'order',0)")
c.execute("INSERT INTO CreditLedger VALUES('s','a','spend',-20,'job',0)")
assert c.execute("SELECT balance FROM CreditBalance WHERE user_id='a'").fetchone()[0]==40
assert c.execute("SELECT balance FROM CreditBalance WHERE user_id='b'").fetchone()[0]==0
rejects("UPDATE CreditLedger SET amount=100 WHERE id='l'")
rejects("DELETE FROM CreditLedger WHERE id='l'")
rejects("INSERT INTO CreditLedger VALUES('dup','a','purchase',60,'order',0)")
rejects("INSERT INTO CreditLedger VALUES('bad','a','spend',20,'bad',0)")
c.execute("INSERT INTO Job(id,project_id,stage,status,idempotency_key,created_at) VALUES('j','p','analysis','queued','once',0)")
rejects("INSERT INTO Job(id,project_id,stage,status,idempotency_key,created_at) VALUES('j2','p','analysis','queued','once',0)")
rejects("INSERT INTO Clip(id,project_id,start_ms,end_ms,hook_line,rank) VALUES('bad','p',20,10,'hook',1)")
c.execute("INSERT INTO Clip(id,project_id,start_ms,end_ms,hook_line,rank) VALUES('cl','p',0,1000,'hook',1)")
c.execute("DELETE FROM User WHERE id='a'")
for table in ['Project','Clip','Job','ConsentRecord','CreditLedger']:
 assert c.execute('SELECT count(*) FROM '+table).fetchone()[0]==0,table
assert c.execute('PRAGMA foreign_key_check').fetchall()==[]
print('passed')`,
      migration,
    ]).toString();
    expect(output.trim()).toBe("passed");
  });
});
