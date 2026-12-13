import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { initial } from "../lib/sample.ts";
import { load, commit } from "../lib/store.ts";
import {
  updateShop,
  reconcile,
  balances,
  sum,
  priceFor,
  summary,
  dateInNepal,
  post,
} from "../lib/ledger.ts";
const item = (id, g, n = 0, price) => ({ id, g, n, price });
const order = (kind, contact, ...items) => ({ kind, contact, items });
const total = (s) => sum(Object.values(balances(s.entries)), (q) => q.g);
const buy = order("purchase", "farm", item("live", 20000, 10, 22000));
const first = updateShop(initial(false), buy);
const batch = order(
  "process",
  "",
  item("live", 12000, 6),
  item("whole", 6000),
  item("leg", 2000),
  item("breast", 1000),
);

test("receipt, wholesale, two processing stages, retail, goat meat and physical count", () => {
  let s = first;
  const apply = (a) => (s = updateShop(s, a));
  assert.deepEqual(balances(s.entries).live, { g: 20000, n: 10 });
  apply(order("wholesale", "cold", item("live", 8000, 4, 26000)));
  apply(batch);
  assert.equal(total(s), 9000);
  assert.equal(s.entries.at(-1).loss, 3000);
  assert.deepEqual(balances(s.entries).live, { g: 0, n: 0 });
  apply(order("process", "", item("whole", 2000), item("wing", 800), item("leg", 1200)));
  assert.equal(total(s), 9000);
  assert.equal(balances(s.entries).whole.g, 4000);
  apply(order("retail", "", item("whole", 1000, 0, 41000), item("leg", 500, 0, 46000)));
  apply(order("purchase", "goats", item("goat", 10000, 0, 94000)));
  apply(order("retail", "", item("goat", 1500, 0, 125000)));
  assert.equal(total(s), 16000);
  assert.equal(balances(s.entries).leg.g, 2700);
  const day = summary(s.entries, s.entries[0].date);
  assert.equal(day.purchases, 1380000);
  assert.equal(day.wholesale, 208000);
  assert.equal(day.retail, 251500);
  assert.equal(day.sales, 459500);
  apply({ kind: "count", items: [item("leg", 2500)], note: "Weigh-in" });
  assert.equal(total(s), 15800);
  assert.equal(s.entries.at(-1).lines[0].g, -200);
  const dayRows = reconcile(s, day.day);
  assert.deepEqual(dayRows[0].counts, [0, 10, -6, 4, 0, 0]);
  for (const row of dayRows)
    for (const series of [row.data, row.counts]) {
      const [opening, received, process, sold, adjustment, close] = series;
      assert.equal(opening + received + process - sold + adjustment, close);
    }
  assert.equal(summary(s.entries, day.day).sales, 459500);
  console.log("Rs 4,595 sales | Rs 13,800 purchases | 3 kg loss | 16 kg closing | 15.8 kg after count");
});

test("reject overselling, orphaned quantities, duplicate or wrong outputs, extra weight, invalid fractions", () => {
  const bad = [
    order("wholesale", "cold", item("live", 21000, 10, 26000)),
    order("retail", "", item("live", 19000, 10, 22000)),
    order("process", "", item("live", 20000, 10), item("whole", 20001)),
    order("process", "", item("live", 20000, 10), item("leg", 2000), item("leg", 1000)),
    order("process", "", item("live", 20000, 10), item("goat", 19000)),
    order("purchase", "farm", item("live", 22000, 2.5, 25000)),
    order("purchase", "farm", item("whole", 5000, 0, 0)),
    order("count", "", item("live", -2, 0)),
    order("retail", "", item("live", 2000, 1, 30000), item("wing", 200, 0, 34000)),
  ];
  for (const a of bad) assert.throws(() => updateShop(first, a));
  assert.equal(total(first), 20000);
});

test("catalog price precedence, preserved historical prices, piece tracking and goat processing", () => {
  const p = first.products[0],
    c = first.contacts[0];
  assert.equal(priceFor(p, c, "purchase"), 22000);
  assert.equal(priceFor(p, undefined, "purchase"), 22500);
  const s = updateShop(first, {
    kind: "contact",
    contact: { ...c, prices: { live: { purchase: 21750 } } },
  });
  assert.equal(priceFor(p, s.contacts[0], "purchase"), 21750);
  assert.equal(s.entries[0].lines[0].price, 22000);
  assert.throws(() => updateShop(s, { kind: "product", product: { ...p, group: "ready", unit: "kg" } }));
  const t = updateShop(
    s,
    { kind: "product", product: { ...p, id: "", name: "Test pack", group: "cut", unit: "pieces" } },
    "pack",
  );
  const u = updateShop(
    t,
    order("purchase", "goats", item("goatlive", 30000, 1, 60000), item("pack", 1000, 4, 10000)),
  );
  const v = updateShop(u, order("process", "", item("goatlive", 30000, 1), item("goat", 16000)));
  assert.equal(balances(v.entries).goat.g, 16000);
  assert.deepEqual(balances(v.entries).pack, { g: 1000, n: 4 });
  assert.equal(v.entries.at(-1).loss, 14000);
});

test("fictional month reconciles from zero and Nepal day boundary holds", () => {
  const s = initial(true, { date: "2026-01-01", time: "00:01" });
  assert.equal(
    total(s),
    sum(s.entries, (e) =>
      e.kind === "purchase"
        ? sum(e.lines, (l) => l.g)
        : e.kind === "process"
          ? -e.loss
          : sum(e.lines, (l) => l.g),
    ),
  );
  assert.equal(dateInNepal(new Date("2026-01-01T18:15:00Z")), "2026-01-02");
  assert.equal(post(s, order("retail", "", item("goat", 125, 0, 125050))).amount, 15631);
});

// Exercise the production SQL with an in-memory SQLite adapter for D1.
function database() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../drizzle/0000_ledger.sql", import.meta.url), "utf8"));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        args: [],
        bind(...args) {
          this.args = args;
          return this;
        },
        run() {
          if (sql.startsWith("SELECT")) return { results: statement.all(...this.args) };
          return { meta: statement.run(...this.args) };
        },
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const r = statements.map((s) => s.run());
        db.exec("COMMIT");
        return r;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
test("SQL persistence, concurrent save rejection and guarded reset", async () => {
  const db = database();
  const demo = await load(db);
  const blank = await commit(db, demo, { kind: "reset", demo: false });
  const s = await commit(db, blank, buy);
  assert.equal(await commit(db, blank, buy), null);
  assert.equal(await commit(db, blank, { kind: "reset", demo: true }), null);
  assert.equal(total(await load(db)), 20000);
  await commit(db, s, batch);
  const read = await load(db);
  assert.equal(total(read), 17000);
  assert.equal(read.entries.length, 2);
  await commit(db, read, { kind: "reset", demo: false });
  assert.equal((await load(db)).entries.length, 0);
});
