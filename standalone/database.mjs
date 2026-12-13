// Node's SQLite adapter implements only the D1 operations used by Hisab.
// The standalone server keeps data outside the directory it serves.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

export function database(filename = ":memory:") {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000");
  const base = new URL("../drizzle/", import.meta.url);
  db.exec("CREATE TABLE IF NOT EXISTS applied_migrations(name TEXT PRIMARY KEY)");
  for (const name of readdirSync(base)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT 1 FROM applied_migrations WHERE name=?").get(name)) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(readFileSync(new URL(name, base), "utf8"));
      db.prepare("INSERT INTO applied_migrations VALUES (?)").run(name);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return {
    prepare(sql) {
      const st = db.prepare(sql);
      let values = [];
      return {
        bind(...parameters) {
          values = parameters;
          return this;
        },
        first() {
          return st.get(...values) ?? null;
        },
        run() {
          return /^SELECT/i.test(sql)
            ? { results: st.all(...values) }
            : { meta: st.run(...values) };
        },
      };
    },
    batch(statements) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = statements.map((stmt) => stmt.run());
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
