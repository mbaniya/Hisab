import {
  findMember,
  type AccountRow,
  type Issue,
  Problem,
  ensure,
  publicMember,
  administer,
  profile,
  team,
} from "./members.ts";
import { canWrite, projectShop } from "./access.ts";
import { type Action, dateInNepal } from "./ledger.ts";
import { fiscalYear, inBSRange } from "./calendar.ts";
import { dailyReport, fiscalReport } from "./reports.ts";
import { defaults, validPreferences } from "./preferences.ts";
import { load, commit } from "./store.ts";
import { hostedIdentity } from "./identity.ts";

export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
type Identity = (
  db: D1Database,
  req: Request,
  body: Record<string, unknown>,
) => Promise<
  | {
      row: AccountRow | null;
      preferenceId: string;
      issue: Issue;
    }
  | Response
>;
export async function api(
  db: D1Database,
  req: Request,
  localIdentity?: Identity,
): Promise<Response> {
  try {
    const url = new URL(req.url);
    const path = url.pathname;
    const post = req.method === "POST";
    ensure(post || req.method === "GET", "Method unavailable.", 405);
    let b: Record<string, unknown> = {};
    if (post) {
      ensure(
        req.headers.get("x-hisab") === "1" &&
          req.headers.get("content-type")?.split(";")[0] === "application/json" &&
          !["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site") ?? "") &&
          (!req.headers.get("origin") || req.headers.get("origin") === url.origin),
        "Open the private app to save.",
        403,
      );
      const raw = await req.text();
      ensure(raw.length <= 100000);
      b = JSON.parse(raw);
      ensure(b && typeof b === "object" && !Array.isArray(b));
    }
    const auth = await (localIdentity ?? hostedIdentity)(db, req, path === "/api/account" ? b : {});
    if (auth instanceof Response) return auth;
    const { row, issue, preferenceId } = auth;
    if (!row && path === "/api/account" && !post && !localIdentity) return reply({ step: "link" });
    ensure(row?.enabled && !row.temporary, "Sign in to Hisab.", 401);
    let user = publicMember(row);
    // Owner-only inspection can narrow access, never impersonate a writer.
    const preview = url.searchParams.get("preview");
    if (preview) {
      ensure(!post && user.role === "owner", "Access unavailable.", 403);
      const target = await findMember(db, preview);
      ensure(target?.enabled && target.role !== "owner", "Access unavailable.", 403);
      user = publicMember(target);
      if (path === "/api/preferences") return reply(defaults);
    }
    if (path === "/api/account") {
      ensure(!post || b.op === "link", "Method unavailable.", 405);
      return reply({ user, profile: await profile(db), local: !!localIdentity });
    }
    if (path === "/api/team") {
      ensure(user.role === "owner", "Super Admin only.", 403);
      return reply(post ? await administer(db, user, b, issue) : await team(db));
    }
    if (path === "/api/preferences") {
      if (!post) {
        const p = await db
          .prepare("SELECT settings FROM display_preferences WHERE owner_id=?")
          .bind(preferenceId)
          .first<{ settings: string }>();
        const value = p ? JSON.parse(p.settings) : defaults;
        return reply(validPreferences(value) ? value : defaults);
      }
      ensure(validPreferences(b));
      const { language, calendar, hidden } = b;
      await db
        .prepare(
          "INSERT INTO display_preferences(owner_id,settings) VALUES(?,?) ON CONFLICT(owner_id) DO UPDATE SET settings=excluded.settings",
        )
        .bind(preferenceId, JSON.stringify({ language, calendar, hidden }))
        .run();
      return reply({ ok: true });
    }
    if (path === "/api/reports" && !post) {
      ensure(user.rights.reports, "Access unavailable.", 403);
      const date = url.searchParams.get("day"),
        year = Number(url.searchParams.get("year"));
      if (date) {
        ensure(
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            inBSRange(date) &&
            new Date(date).toISOString().slice(0, 10) === date,
        );
        return reply(dailyReport(await load(db), date));
      }
      const current = fiscalYear(dateInNepal());
      ensure(year === current || year === current - 1, "Check the fiscal year.");
      return reply(fiscalReport(await load(db), year));
    }
    ensure(path === "/api/shop", "Unknown page.", 404);
    if (!post) return reply(projectShop(await load(db), user.rights));
    const action = b.action as Action;
    ensure(
      action && typeof action.kind === "string" && canWrite(user, action.kind),
      "Access unavailable.",
      403,
    );
    const shop = await load(db);
    const conflict =
      "The shop changed on another device. Close this form and refresh to check the latest stock.";
    ensure(b.rev === shop.rev, conflict, 409);
    let saved;
    try {
      saved = await commit(db, shop, action, user);
    } catch (e) {
      if (
        e instanceof Error &&
        e.constructor === Error &&
        !/D1_|SQLITE|database|constraint/i.test(e.message)
      )
        throw new Problem(e.message);
      throw e;
    }
    ensure(saved, conflict, 409);
    return reply(projectShop(saved, user.rights));
  } catch (e) {
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    if (e instanceof SyntaxError || e instanceof TypeError)
      return reply({ error: "Check the details." }, 400);
    return reply({ error: "Unable to complete the request. Try again." }, 500);
  }
}
