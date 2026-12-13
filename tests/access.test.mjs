import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../standalone/database.mjs";
import { localAuth } from "../standalone/auth.mjs";
import { api } from "../lib/api.ts";
import { cashier, full, validRights } from "../lib/access.ts";
import { fiscalDates, fiscalYear, fiscalLabel } from "../lib/calendar.ts";
import { fiscalReport } from "../lib/reports.ts";
import { dateInNepal, stamp } from "../lib/ledger.ts";
import { initial } from "../lib/sample.ts";
import { commit, load } from "../lib/store.ts";
import { findMember, publicMember } from "../lib/members.ts";
function client(db, identity, auth) {
  let cookie = "";
  return async (path, body, status = 200, extra = {}) => {
    const headers = { "content-type": "application/json", "x-hisab": "1", cookie, ...extra };
    if (identity) headers["oai-authenticated-user-id"] = identity;
    const req = new Request("https://example.test/api/" + path, {
      headers,
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    });
    const r = await api(db, req, auth);
    if (r.headers.has("set-cookie")) cookie = r.headers.get("set-cookie").split(";")[0];
    const data = await r.json();
    assert.equal(r.status, status, path + " " + (data.error || body?.op || "read"));
    return data;
  };
}
const create = {
  op: "create",
  username: "suman",
  name: "Sample cashier",
  role: "staff",
  rights: cashier,
};
test("site membership is bound once, invite is single use, sales projection and mutations are enforced", async () => {
  const db = database(),
    owner = client(db, "A"),
    staff = client(db, "B"),
    unknown = client(db, "C");
  await client(db)("shop", null, 401);
  assert.equal((await owner("account")).user.role, "owner");
  assert.equal((await unknown("account")).step, "link");
  await unknown("shop", null, 401);
  await owner("team", { ...create, role: "owner" }, 400);
  await owner("team", create, 403, { "sec-fetch-site": "cross-site" });
  const { code } = await owner("team", create);
  assert.equal(code.length, 32);
  await owner("team", create, 409);
  const b = { op: "link", username: create.username, code };
  assert.equal((await staff("account", b)).user.role, "staff");
  await unknown("account", b, 403);
  await staff("team", null, 403);
  await staff("team", { op: "status", id: "owner", enabled: false }, 403);
  await owner("team", { op: "status", id: "owner", enabled: false }, 403);
  await staff("reports?day=" + dateInNepal(), null, 403);
  const view = await staff("shop");
  assert.ok(view.entries.every((e) => ["retail", "wholesale"].includes(e.kind)));
  assert.ok(!view.contacts.some((c) => c.supplier));
  assert.ok(view.products.every((p) => !p.rates.purchase));
  assert.ok(view.onHand.goat.g > 10);
  for (const kind of [
    "reset",
    "product",
    "contact",
    "purchase",
    "process",
    "count",
    "__proto__",
    "unknown",
  ])
    await staff("shop", { rev: view.rev, action: { kind } }, 403);
  const sale = {
    rev: view.rev,
    action: { kind: "retail", items: [{ id: "goat", g: 10, n: 0, price: 125000 }] },
  };
  const next = await staff("shop", sale);
  assert.equal(next.onHand.goat.g, view.onHand.goat.g - 10);
  await staff("shop", sale, 409);
  const team = await owner("team");
  assert.equal(team.activity.filter((a) => a.event === "retail").length, 1);
  assert.equal(JSON.stringify(team).includes("verifier"), false);
  assert.equal(JSON.stringify(team).includes(code), false);
  const user = team.members.find((v) => v.role === "staff");
  const testAs = "?preview=" + user.id;
  assert.deepEqual((await owner("account" + testAs)).user.rights, cashier);
  const preview = await owner("shop" + testAs);
  assert.deepEqual(preview.entries, next.entries);
  await owner("shop" + testAs, { rev: next.rev, action: sale.action }, 403);
  await owner("team" + testAs, null, 403);
  await staff("account?preview=owner", null, 403);
  const old = await load(db);
  await owner("team", { op: "status", id: user.id, version: user.version, enabled: false });
  await staff("shop", null, 401);
  assert.equal(await commit(db, old, sale.action, user), null);
  assert.equal((await load(db)).rev, old.rev);
  db.close();
});
test("report-only access, profile revision checks, separate display settings and reset", async () => {
  const db = database(),
    o = client(db, "ownerId"),
    r = client(db, "report");
  const { profile } = await o("account");
  const update = {
    ...profile,
    op: "profile",
    name: "Example shop",
    phone: "000-00000",
    tax_id: "TEST",
    address: "Sample street",
  };
  assert.equal((await o("team", update)).profile.name, "Example shop");
  await o("team", update, 409);
  const { code } = await o("team", { ...create, rights: { ...cashier, sales: 0, reports: 1 } });
  const { user } = await r("account", { op: "link", username: "suman", code });
  const info = await r("shop");
  assert.deepEqual([info.contacts, info.products, info.entries], [[], [], []]);
  assert.ok(!("today" in (await r("reports?day=" + dateInNepal()))));
  const y = fiscalYear(dateInNepal());
  const fy = await r("reports?year=" + y);
  assert.equal(fy.monthly.length, 12);
  assert.equal(fy.sales, fy.retail + fy.wholesale);
  await r("reports?year=" + (y - 1));
  await r("reports?year=" + (y - 2), null, 400);
  await r("preferences", { language: "ne", calendar: "AD", hidden: ["Reports"] });
  assert.equal((await o("preferences")).calendar, "BS");
  assert.equal((await r("preferences")).calendar, "AD");
  await o("team", { op: "reset", id: user.id, version: user.version });
  await r("shop", null, 401);
  assert.ok(!validRights({ ...full, catalog: 9 }));
  db.close();
});
test("BS fiscal rollover at Nepal midnight carries physical stock without posting a second purchase", () => {
  const y = 2083;
  assert.equal(fiscalLabel(y), "2083/84");
  assert.equal(fiscalDates(y).first, "2026-07-17");
  assert.equal(fiscalYear(stamp(new Date("2026-07-16T18:14:59Z")).date), 2082);
  assert.equal(fiscalYear(stamp(new Date("2026-07-16T18:15:00Z")).date), 2083);
  const shop = initial(true, { date: "2026-07-17", time: "16:00" });
  const before = fiscalReport(shop, 2082),
    after = fiscalReport(shop, 2083);
  assert.equal(before.closing, after.opening);
  assert.ok(after.opening > 0);
  assert.equal(after.monthly[0].month, 4);
  assert.equal(after.monthly.at(-1).month, 3);
  assert.equal(
    before.purchases + after.purchases,
    shop.entries.filter((e) => e.kind === "purchase").reduce((s, e) => s + e.amount, 0),
  );
});
test("standalone owner setup, hashed temporary credentials, change, expiry and session revocation", async () => {
  const db = database();
  let now = Date.now();
  const auth = localAuth(() => now);
  const o = client(db, null, auth),
    s = client(db, "ignored", auth);
  const password = crypto.randomUUID();
  assert.equal((await o("account")).step, "setup");
  await o("account", { op: "setup", name: "Shop owner", username: "super", password });
  await s("account", { op: "setup", name: "owner", username: "super", password }, 409);
  await s("shop", null, 401);
  const fresh = crypto.randomUUID();
  await o("account", { op: "change", current: crypto.randomUUID(), password: fresh }, 403);
  await o("account", { op: "change", current: password, password: fresh });
  await o("team", { ...create, password: "weak" }, 400);
  const tmp = crypto.randomUUID();
  await o("team", { ...create, password: tmp });
  const user = (await o("team")).members.find((m) => m.role === "staff");
  assert.ok(!(await findMember(db, user.id)).verifier.includes(tmp));
  const login = { op: "login", username: user.username, password: tmp };
  await s("account", login);
  assert.equal((await s("account")).step, "change");
  await s("shop", null, 401);
  const changed = crypto.randomUUID();
  await s("account", { op: "change", password: changed });
  await s("shop");
  await s("account", { op: "logout" });
  await s("shop", null, 401);
  await s("account", login, 401);
  await s("account", { ...login, password: changed });
  const current = (await s("account")).user;
  await o("team", { op: "edit", ...current, name: "Updated", role: "admin", rights: full });
  await s("shop", null, 401);
  await s("account", { ...login, password: changed });
  assert.equal((await s("account")).user.role, "admin");
  await s("team", null, 403);
  await s("shop", { rev: 1, action: { kind: "reset" } }, 403);
  now += 16 * 60000;
  await s("shop", null, 401);
  db.close();
});
