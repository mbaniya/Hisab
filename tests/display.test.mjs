import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { defaults, validPreferences, pages, pageFromHash, landing } from "../lib/preferences.ts";
import { display } from "../lib/display.ts";
import { splitDay, isoDay, displayDate, inBSRange, daysInMonth } from "../lib/calendar.ts";
import { initial } from "../lib/sample.ts";
import { summary, balances, shift } from "../lib/ledger.ts";

test("AD and BS agree at new year, month boundaries and reference dates", () => {
  for (const [iso, year, month, day] of [
    ["2024-04-13", 2081, 1, 1],
    ["2025-04-14", 2082, 1, 1],
    ["2026-04-13", 2082, 12, 30],
    ["2026-04-14", 2083, 1, 1],
    ["2026-07-17", 2083, 4, 1],
    ["2026-09-17", 2083, 6, 1],
    ["2026-11-17", 2083, 8, 1],
    ["2026-12-13", 2083, 8, 27],
    ["2026-12-15", 2083, 8, 29],
    ["2026-12-16", 2083, 9, 1],
  ]) {
    assert.deepEqual(splitDay(iso, "BS"), { year, month, day });
    assert.equal(isoDay({ year, month, day }, "BS"), iso);
  }
  assert.equal(daysInMonth(2024, 2, "AD"), 29);
  assert.equal(daysInMonth(2083, 3, "BS"), 32);
  assert.throws(() => isoDay({ year: 2083, month: 8, day: 30 }, "BS"));
  assert.throws(() => isoDay({ year: 2026, month: 2, day: 29 }, "AD"));
  assert.equal(inBSRange("2034-04-14"), false);
  assert.ok(displayDate("2034-04-14", "BS", "en", true).endsWith(" AD"));
});

test("every available date round-trips through the Nepali picker", () => {
  for (let d = "2000-01-01"; d <= "2034-04-13"; d = shift(d, 1)) {
    assert.equal(isoDay(splitDay(d, "BS"), "BS"), d);
  }
});

test("language and date choices leave transaction identity, totals and balances unchanged", () => {
  const date = "2026-12-13";
  const shop = initial(true, { date, time: "16:00" });
  const reference = summary(shop.entries, date);
  const stock = balances(shop.entries);
  for (const [language, calendar, shown] of [
    ["en", "AD", "13 December 2026 AD"],
    ["ne", "AD", "१३ डिसेम्बर २०२६ ई.सं."],
    ["en", "BS", "27 Mangsir 2083 BS"],
    ["ne", "BS", "२७ मंसिर २०८३ वि.सं."],
  ]) {
    const ui = display({ ...defaults, calendar, language });
    assert.equal(ui.formatDate(date, true), shown);
    assert.equal(ui.productName({ id: "custom", name: "Chicken liver" }), "Chicken liver");
    assert.equal(ui.productName({ id: "live", name: "My special chicken" }), "My special chicken");
    assert.equal(ui.partyName({ contact: "abc", party: "In-house" }), "In-house");
    assert.equal(ui.t("Inventory"), language === "en" ? "Inventory" : "मौज्दात");
    const actual = isoDay(splitDay(date, calendar), calendar);
    assert.deepEqual(summary(shop.entries, actual), reference);
    assert.deepEqual(balances(shop.entries, actual), stock);
  }
});

test("all 256 page combinations have an accessible landing page and recoverable settings", () => {
  for (let mask = 0; mask < 256; mask++) {
    const pref = { ...defaults, hidden: pages.filter((_, i) => Boolean(mask & (1 << i))) };
    assert.ok(validPreferences(pref));
    assert.equal(pageFromHash("#settings", pref), "Settings");
    const first = landing(pref);
    for (const tab of pages) {
      assert.equal(pageFromHash("#" + tab.toLowerCase(), pref), pref.hidden.includes(tab) ? first : tab);
    }
    assert.equal(first === "Settings", mask === 255);
  }
  for (const patch of [
    { hidden: ["Settings"] },
    { hidden: ["Inventory", "Inventory"] },
    { calendar: "bad" },
    { language: "de" },
  ])
    assert.equal(validPreferences({ ...defaults, ...patch }), false);
});

test("existing transactions survive preference migration and changes", () => {
  const db = new DatabaseSync(":memory:");
  const migrate = (name) =>
    db.exec(readFileSync(new URL("../drizzle/" + name + ".sql", import.meta.url), "utf8"));
  migrate("0000_ledger");
  db.exec("INSERT INTO journal VALUES(22,'example');");
  migrate("0001_display_preferences");
  const set = db.prepare(
    "INSERT INTO display_preferences(owner_id,settings) VALUES(?,?) ON CONFLICT(owner_id) DO UPDATE SET settings=excluded.settings",
  );
  set.run("one", JSON.stringify(defaults));
  set.run("two", JSON.stringify(defaults));
  set.run("one", JSON.stringify({ ...defaults, calendar: "BS", language: "ne" }));
  const get = (id) =>
    JSON.parse(db.prepare("SELECT settings FROM display_preferences WHERE owner_id=?").get(id).settings);
  assert.equal(get("one").calendar, "BS");
  assert.deepEqual(get("two"), defaults);
  assert.equal(db.prepare("SELECT entry FROM journal WHERE revision=22").get().entry, "example");
  db.close();
});
