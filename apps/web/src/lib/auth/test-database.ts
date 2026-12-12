import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { AuthDatabase, AuthStatement, SqlValue } from "./database";

class Statement implements AuthStatement {
  values: SqlValue[] = [];
  constructor(
    readonly sql: string,
    readonly sqlite: DatabaseSync,
  ) {}
  bind(...values: SqlValue[]) {
    this.values = values;
    return this;
  }
  async first<T>(): Promise<T | null> {
    return (
      (this.sqlite.prepare(this.sql).get(...this.values) as T | undefined) ??
      null
    );
  }
  async all<T>() {
    return {
      results: this.sqlite.prepare(this.sql).all(...this.values) as T[],
    };
  }
  async run() {
    return this.sqlite.prepare(this.sql).run(...this.values);
  }
}
export class Database implements AuthDatabase {
  sqlite = new DatabaseSync(":memory:");
  constructor() {
    this.sqlite.exec("PRAGMA foreign_keys=ON");
    for (const file of [
      "0001_init.sql",
      "0002_auth.sql",
      "0003_google_auth.sql",
      "0004_account_deletion.sql",
      "0005_uploads.sql",
      "0006_project_uploads.sql",
      "0007_project_selection.sql",
    ]) {
      this.sqlite.exec(
        readFileSync(
          new URL(`../../../migrations/${file}`, import.meta.url),
          "utf8",
        ),
      );
    }
  }
  prepare(sql: string) {
    return new Statement(sql, this.sqlite);
  }
  async batch(statements: AuthStatement[]) {
    this.sqlite.exec("BEGIN");
    try {
      const results = statements.map((statement) => {
        const s = statement as Statement;
        return this.sqlite.prepare(s.sql).run(...(s.values as SQLInputValue[]));
      });
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }
}
