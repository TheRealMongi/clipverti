export type SqlValue = string | number | null;
export interface AuthStatement {
  bind(...values: SqlValue[]): AuthStatement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}
/** Native D1 implements this subset; batch must be atomic and ordered. */
export interface AuthDatabase {
  prepare(sql: string): AuthStatement;
  batch(statements: AuthStatement[]): Promise<unknown[]>;
}
