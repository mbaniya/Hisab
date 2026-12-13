import { type Action, type Shop, updateShop } from "./ledger.ts";
import { initial } from "./sample.ts";

type Row = { revision: number; catalog: string; samples: string };
function serialize({ products, contacts, demo }: Shop) {
  return JSON.stringify({ products, contacts, demo });
}
export async function load(db: D1Database): Promise<Shop> {
  const [main, journal] = await db.batch([
    db.prepare("SELECT * FROM shop WHERE id=1"),
    db.prepare("SELECT entry FROM journal ORDER BY revision"),
  ]);
  const row = main.results[0] as Row | undefined;
  if (!row) {
    const start = initial();
    const created = await db
      .prepare("INSERT OR IGNORE INTO shop VALUES(1,1,?,?)")
      .bind(serialize(start), JSON.stringify(start.entries))
      .run();
    return created.meta.changes ? start : load(db);
  }
  const entries = JSON.parse(row.samples).concat(
    journal.results.map((r) => JSON.parse((r as { entry: string }).entry)),
  );
  return { ...JSON.parse(row.catalog), rev: row.revision, entries };
}

// D1 batches are atomic. Both statements are conditional on the revision
// read by this device, so concurrent saves cannot oversell the same stock.
export async function commit(db: D1Database, before: Shop, action: Action): Promise<Shop | null> {
  const reset = action.kind === "reset";
  const next = reset
    ? { ...initial(action.demo === true), rev: before.rev + 1 }
    : updateShop(before, action);
  const writes = [];
  if (reset) {
    writes.push(
      db.prepare("DELETE FROM journal WHERE (SELECT revision FROM shop WHERE id=1)=?").bind(before.rev),
    );
    writes.push(
      db
        .prepare("UPDATE shop SET catalog=?,samples=?,revision=? WHERE id=1 AND revision=?")
        .bind(serialize(next), JSON.stringify(next.entries), next.rev, before.rev),
    );
  } else {
    if (next.entries.length > before.entries.length) {
      writes.push(
        db
          .prepare("INSERT INTO journal SELECT ?,? WHERE (SELECT revision FROM shop WHERE id=1)=?")
          .bind(next.rev, JSON.stringify(next.entries.at(-1)), before.rev),
      );
    }
    writes.push(
      db
        .prepare("UPDATE shop SET catalog=?,revision=? WHERE id=1 AND revision=?")
        .bind(serialize(next), next.rev, before.rev),
    );
  }
  const result = await db.batch(writes);
  return result.at(-1)?.meta.changes === 1 ? next : null;
}
