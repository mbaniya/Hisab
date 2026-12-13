// Verify the production assets through the same request handler without opening a port.
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { handler, address } from "./http.mjs";
import { database } from "./database.mjs";
import { localAuth } from "./auth.mjs";

const db = database();
const serve = handler(db, localAuth());
async function get(url) {
  const req = Object.assign(Readable.from([]), { url, method: "GET", headers: { host: address } });
  const headers = {};
  let status = 200,
    result;
  await serve(req, {
    setHeader(k, v) {
      headers[k] = v;
    },
    writeHead(code) {
      status = code;
    },
    end(value) {
      result = value;
    },
  });
  assert.equal(status, 200, url);
  assert.ok(result.length > 100, url);
  assert.ok(headers["Content-Security-Policy"]);
  return result.toString();
}
const html = await get("/");
const assets = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]);
assert.equal(assets.length, 2);
for (const asset of assets) {
  const content = await get(asset);
  if (asset.endsWith(".js")) {
    assert.match(content, /Users & access/);
    assert.match(content, /Fiscal year/);
    assert.ok(
      !content.includes("node:sqlite") &&
        !content.includes("scrypt") &&
        !content.includes("oai-authenticated-user-id"),
    );
  }
}
for (const path of ["/favicon.svg", "/shop.svg", "/Devanagari.woff2", "/Inter.woff2"])
  await get(path);
db.close();
console.log("Verified standalone HTML, CSS, JavaScript, illustrations and both fonts.");
