import { full, validRights, type Member, type Profile, type Team } from "./access.ts";
export type AccountRow = {
  id: string;
  username: string;
  name: string;
  role: Member["role"];
  permissions: string;
  enabled: number;
  identity: string | null;
  verifier: string | null;
  temporary: number;
  expires: number | null;
  version: number;
};
export type Issue = (value: unknown) => Promise<{ verifier: string; code?: string }>;
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function ensure(x: unknown, message = "Check the details.", status = 400): asserts x {
  if (!x) throw new Problem(message, status);
}
export function field(s: unknown, max: number, required = false) {
  ensure(
    typeof s === "string" &&
      s.trim().length <= max &&
      (!required || s.trim()) &&
      !/[\u0000-\u001f]/.test(s),
  );
  return s.trim();
}
export function username(s: unknown) {
  const value = field(s, 32, true).toLowerCase();
  ensure(
    /^[a-z0-9][a-z0-9._-]{2,31}$/.test(value),
    "Use 3–32 letters, numbers, dots, dashes or underscores.",
  );
  return value;
}
export function publicMember(row: AccountRow): Member {
  const rights = row.role === "staff" ? JSON.parse(row.permissions) : full;
  ensure(validRights(rights), "Access unavailable.", 403);
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    username: row.username,
    enabled: !!row.enabled,
    temporary: !!row.temporary,
    rights,
    version: row.version,
    expires: row.expires,
  };
}
export function findMember(db: D1Database, id: string) {
  return db.prepare("SELECT * FROM members WHERE id=?").bind(id).first<AccountRow>();
}
export function audit(
  db: D1Database,
  actor: string,
  event: string,
  subject: string,
  conditional = true,
) {
  return db
    .prepare(
      "INSERT INTO activity(actor,event,subject,at) SELECT ?,?,?,?" +
        (conditional ? " WHERE changes()=1" : ""),
    )
    .bind(actor, event, subject, new Date().toISOString());
}
export async function setup(
  db: D1Database,
  identity: string | null,
  verifier: string | null,
  login = "owner",
  name = "Shop owner",
) {
  await db.batch([
    db
      .prepare(
        "INSERT OR IGNORE INTO members (id,username,name,role,permissions,identity,verifier,created) VALUES ('owner',?,?,'owner',?,?,?,?)",
      )
      .bind(login, name, JSON.stringify(full), identity, verifier, new Date().toISOString()),
    audit(db, login, "Shop created", name),
    db.prepare(
      "INSERT OR IGNORE INTO shop_profile(id,name,address,phone,tax_id) VALUES (1,'Demo shop','','','')",
    ),
  ]);
}
export async function profile(db: D1Database) {
  return (await db
    .prepare("SELECT name,phone,address,tax_id,version FROM shop_profile WHERE id=1")
    .first<Profile>())!;
}
export async function team(db: D1Database): Promise<Team> {
  const [members, activity] = await db.batch([
    db.prepare("SELECT * FROM members ORDER BY created"),
    db.prepare("SELECT actor,event,subject,at FROM activity ORDER BY id DESC LIMIT 80"),
  ]);
  return {
    members: (members.results as AccountRow[]).map(publicMember),
    activity: activity.results as Team["activity"],
  };
}
export async function administer(
  db: D1Database,
  actor: Member,
  b: Record<string, unknown>,
  issue: Issue,
) {
  ensure(actor.role === "owner" && actor.enabled, "Super Admin only.", 403);
  const change = async (stmt: D1PreparedStatement, event: string, subject: string) => {
    const [r] = await db.batch([stmt, audit(db, actor.username, event, subject)]);
    ensure(r.meta.changes === 1, "Details changed. Reload and try again.", 409);
  };
  if (b.op === "profile") {
    const name = field(b.name, 80, true),
      address = field(b.address, 160),
      phone = field(b.phone, 24),
      tax = field(b.tax_id, 32);
    ensure(!phone || /^[+0-9०-९() -]{5,24}$/.test(phone), "Check the phone number.");
    ensure(Number.isInteger(b.version));
    await change(
      db
        .prepare(
          "UPDATE shop_profile SET name=?,address=?,phone=?,tax_id=?,version=version+1 WHERE id=1 AND version=?",
        )
        .bind(name, address, phone, tax, b.version),
      "Shop updated",
      name,
    );
    return { profile: await profile(db) };
  }
  const existing = b.op === "create" ? null : await findMember(db, field(b.id, 64, true));
  if (b.op !== "create") {
    ensure(existing && existing.role !== "owner", "The Super Admin account is protected.", 403);
    ensure(existing.version === b.version, "Details changed. Reload and try again.", 409);
  }
  if (b.op === "status" && existing) {
    ensure(typeof b.enabled === "boolean");
    await change(
      db
        .prepare("UPDATE members SET enabled=?,version=version+1 WHERE id=? AND version=?")
        .bind(+b.enabled, existing.id, existing.version),
      b.enabled ? "Account enabled" : "Account disabled",
      existing.username,
    );
    return {};
  }
  if (b.op === "reset" && existing) {
    const key = await issue(b.password);
    await change(
      db
        .prepare(
          "UPDATE members SET identity=NULL,verifier=?,temporary=1,expires=?,version=version+1 WHERE id=? AND version=?",
        )
        .bind(key.verifier, Date.now() + 86400000, existing.id, existing.version),
      "Access reset",
      existing.username,
    );
    return { code: key.code };
  }
  ensure(b.op === "create" || b.op === "edit");
  const name = field(b.name, 60, true);
  ensure(b.role === "admin" || b.role === "staff");
  const rights = b.role === "admin" ? full : b.rights;
  ensure(validRights(rights), "Choose at least one permission.");
  if (existing) {
    await change(
      db
        .prepare(
          "UPDATE members SET name=?,role=?,permissions=?,version=version+1 WHERE id=? AND version=?",
        )
        .bind(name, b.role, JSON.stringify(rights), existing.id, existing.version),
      "Permissions updated",
      existing.username,
    );
    return {};
  }
  const login = username(b.username);
  ensure(
    !(await db.prepare("SELECT id FROM members WHERE username=?").bind(login).first()),
    "Username already exists.",
    409,
  );
  const key = await issue(b.password);
  await change(
    db
      .prepare(
        "INSERT OR IGNORE INTO members (id,username,name,role,permissions,verifier,temporary,expires,created) VALUES (?,?,?,?,?,?,1,?,?)",
      )
      .bind(
        crypto.randomUUID(),
        login,
        name,
        b.role,
        JSON.stringify(rights),
        key.verifier,
        Date.now() + 86400000,
        new Date().toISOString(),
      ),
    "User created",
    login,
  );
  return { code: key.code };
}
