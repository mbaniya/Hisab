// Sites authenticates the visitor. A one-time invitation only links an
// already authenticated identity to a pre-approved shop membership.
import { audit, ensure, findMember, setup, username, type AccountRow } from "./members.ts";
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join("");
}
export async function invitation() {
  const code = crypto.randomUUID().replaceAll("-", "");
  return { code, verifier: await digest(code) };
}
export async function hostedIdentity(
  db: D1Database,
  request: Request,
  body: Record<string, unknown>,
) {
  const identity = request.headers.get("oai-authenticated-user-id");
  ensure(identity, "Sign in to Hisab.", 401);
  const key = await digest(identity);
  // First run is private to the sole Site owner. Never reassign this row.
  if (!(await findMember(db, "owner"))) await setup(db, key, null);
  const lookup = () =>
    db.prepare("SELECT * FROM members WHERE identity=?").bind(key).first<AccountRow>();
  let row = await lookup();
  if (!row && body.op === "link") {
    const login = username(body.username);
    ensure(
      typeof body.code === "string" && /^[a-f0-9]{32}$/.test(body.code),
      "Invalid or expired code.",
      403,
    );
    const [result] = await db.batch([
      db
        .prepare(
          "UPDATE members SET identity=?,verifier=NULL,temporary=0,expires=NULL,version=version+1 WHERE username=? AND verifier=? AND enabled=1 AND temporary=1 AND identity IS NULL AND expires>?",
        )
        .bind(key, login, await digest(body.code), Date.now()),
      audit(db, login, "Account linked", login),
    ]);
    ensure(result.meta.changes === 1, "Invalid or expired code.", 403);
    row = await lookup();
  }
  return {
    row,
    preferenceId: row?.role === "owner" ? identity : "staff:" + row?.id,
    issue: invitation,
  };
}
