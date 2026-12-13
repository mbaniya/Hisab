// Local-only password authentication. This module is never bundled into a
// hosted Site. The server treats all client-supplied identity headers as untrusted.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ensure, setup, username, field, findMember, audit } from "../lib/members.ts";
import { reply } from "../lib/api.ts";

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString("hex");
const hash = (value, salt) =>
  derive(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 });
async function issue(password) {
  ensure(
    typeof password === "string" && password.trim().length >= 15 && password.length <= 128,
    "Use 15–128 characters for your password.",
  );
  const salt = random();
  return { verifier: salt + ":" + (await hash(password, salt)).toString("hex") };
}
const idle = 15 * 60 * 1000;
export function localAuth(clock = Date.now) {
  const sessions = new Map(),
    failures = new Map();
  let deriving = false;
  return async (db, req, b) => {
    const account = new URL(req.url).pathname === "/api/account";
    const sid = (req.headers.get("cookie") || "").match(
      /(?:^|;\s*)hisab=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const now = clock();
    for (const [key, value] of sessions)
      if (now >= value.until || now >= value.limit) sessions.delete(key);
    for (const [key, value] of failures) if (now >= value.until) failures.delete(key);
    function replaceSession(row) {
      if (sid) sessions.delete(sid);
      const next = row ? random() : "";
      if (row)
        sessions.set(next, {
          id: row.id,
          version: row.version,
          limit: now + 8 * 3600000,
          until: now + idle,
        });
      const response = reply({ ok: true });
      response.headers.set(
        "Set-Cookie",
        "hisab=" + next + "; Path=/; HttpOnly; SameSite=Strict" + (row ? "" : "; Max-Age=0"),
      );
      return response;
    }
    if (account && b.op === "logout") return replaceSession(null);
    const owner = await findMember(db, "owner");
    if (account && (b.op === "setup" || b.op === "login")) {
      ensure(!deriving, "Try again shortly.", 429);
      deriving = true;
      try {
        const login = username(b.username);
        if (b.op === "setup") {
          ensure(!owner, "The shop already has an owner.", 409);
          const name = field(b.name, 60, true),
            key = await issue(b.password);
          await setup(db, null, key.verifier, login, name);
          const row = await findMember(db, "owner");
          ensure(row?.verifier === key.verifier, "The shop already has an owner.", 409);
          return replaceSession(row);
        }
        const failed = failures.get(login) ?? { count: 0, until: now + 15 * 60000 };
        ensure(failed.count < 5 && failures.size < 100, "Too many attempts. Wait 15 minutes.", 429);
        const error = "Invalid username or password.";
        ensure(typeof b.password === "string" && b.password.length <= 128, error, 401);
        const row = await db.prepare("SELECT * FROM members WHERE username=?").bind(login).first();
        const [salt, expected] = (row?.verifier ?? random() + ":" + random() + random()).split(":");
        const ok = timingSafeEqual(await hash(b.password, salt), Buffer.from(expected, "hex"));
        if (!ok || !row?.enabled || (row.temporary && now >= row.expires)) {
          failures.set(login, { ...failed, count: failed.count + 1 });
          ensure(false, error, 401);
        }
        failures.delete(login);
        await audit(db, login, "Signed in", login, false).run();
        return replaceSession(row);
      } finally {
        deriving = false;
      }
    }
    const session = sessions.get(sid);
    const row = session ? await findMember(db, session.id) : null;
    const prompt = (step) =>
      account && req.method === "GET"
        ? reply({ step })
        : reply({ error: "Sign in to Hisab." }, 401);
    if (!row?.enabled || row.version !== session.version || (row.temporary && now >= row.expires)) {
      sessions.delete(sid);
      return prompt(owner ? "login" : "setup");
    }
    session.until = now + idle;
    if (account && b.op === "change") {
      const [salt, old] = row.verifier.split(":");
      if (!row.temporary) {
        const failed = failures.get(row.username) ?? { count: 0, until: now + 15 * 60000 };
        ensure(failed.count < 5, "Too many attempts. Wait 15 minutes.", 429);
        ensure(typeof b.current === "string" && b.current.length <= 128);
        if (!timingSafeEqual(await hash(b.current, salt), Buffer.from(old, "hex"))) {
          failures.set(row.username, { ...failed, count: failed.count + 1 });
          ensure(false, "Incorrect current password.", 403);
        }
        failures.delete(row.username);
      }
      const key = await issue(b.password);
      ensure(
        !timingSafeEqual(await hash(b.password, salt), Buffer.from(old, "hex")),
        "Choose a different password.",
      );
      const [r] = db.batch([
        db
          .prepare(
            "UPDATE members SET temporary=0,verifier=?,expires=NULL,version=version+1 WHERE id=? AND enabled=1 AND version=?",
          )
          .bind(key.verifier, row.id, row.version),
        audit(db, row.username, "Password changed", row.username),
      ]);
      ensure(r.meta.changes === 1, "Sign in to Hisab.", 401);
      return replaceSession({ ...row, version: row.version + 1 });
    }
    if (row.temporary) return prompt("change");
    return { row, preferenceId: row.id, issue };
  };
}
