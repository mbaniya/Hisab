import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handler, address } from "../standalone/http.mjs";
import { database } from "../standalone/database.mjs";
import { localAuth } from "../standalone/auth.mjs";

export function transport(db) {
  const serve = handler(db, localAuth());
  let cookie = "";
  return async (url, data, headers = {}) => {
    const body = data ? JSON.stringify(data) : "";
    const req = Object.assign(Readable.from([Buffer.from(body)]), {
      url,
      method: data ? "POST" : "GET",
      headers: {
        host: address,
        "x-hisab": "1",
        "content-type": "application/json",
        cookie,
        ...headers,
      },
    });
    let status = 200,
      result;
    const res = {
      setHeader() {},
      writeHead(code, h) {
        status = code;
        if (h?.["set-cookie"]) cookie = h["set-cookie"].split(";")[0];
      },
      end(value) {
        result = value;
      },
    };
    await serve(req, res);
    return { status, result, cookie };
  };
}

test("standalone server denies unrecognized hosts, off-site requests, private files and signed-out traffic", async () => {
  const db = database(),
    call = transport(db);
  assert.equal((await call("/api/account", null, { host: "invalid.test" })).status, 403);
  assert.equal(
    (await call("/api/account", { op: "setup" }, { origin: "https://example.test" })).status,
    403,
  );
  assert.equal((await call("/.hisab/shop.sqlite")).status, 404);
  assert.equal((await call("/api/shop")).status, 401);
  const s = await call("/api/account", {
    op: "setup",
    name: "Demo",
    username: "demo",
    password: crypto.randomUUID(),
  });
  assert.equal(s.status, 200);
  assert.ok(s.cookie.startsWith("hisab="));
  assert.equal((await call("/api/shop")).status, 200);
  await call("/api/account", { op: "logout" });
  assert.equal((await call("/api/shop")).status, 401);
  db.close();
});
test("a restart keeps shop records, requires fresh sign-in and reapplies no migrations", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hisab-test-"));
  const file = join(dir, "shop.sqlite");
  try {
    let db = database(file),
      call = transport(db);
    const password = crypto.randomUUID();
    const { cookie } = await call("/api/account", {
      op: "setup",
      name: "Demo",
      username: "demo",
      password,
    });
    const view = JSON.parse((await call("/api/shop")).result);
    db.close();
    db = database(file);
    call = transport(db);
    assert.equal((await call("/api/shop", null, { cookie })).status, 401);
    assert.equal(
      (await call("/api/account", { op: "login", username: "demo", password })).status,
      200,
    );
    assert.deepEqual(JSON.parse((await call("/api/shop")).result), view);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
