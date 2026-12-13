import { env } from "cloudflare:workers";
import { validPreferences, defaults } from "../../../lib/preferences";

export const dynamic = "force-dynamic";
const reply = (p: unknown, status = 200) =>
  Response.json(p, { status, headers: { "Cache-Control": "private, no-store" } });
// Private Sites supplies the viewer identity. Local loopback has no sign-in.
function owner(request: Request) {
  return (
    request.headers.get("oai-authenticated-user-id") ||
    (["localhost", "127.0.0.1", "terminal.local", "[::1]"].includes(new URL(request.url).hostname)
      ? "local"
      : null)
  );
}
export async function GET(request: Request) {
  const id = owner(request);
  if (!id) return reply(null, 401);
  const row = await env.DB.prepare("SELECT settings FROM display_preferences WHERE owner_id=?")
    .bind(id)
    .first<{ settings: string }>();
  const p = row ? JSON.parse(row.settings) : defaults;
  return reply(validPreferences(p) ? p : defaults);
}
export async function POST(request: Request) {
  const id = owner(request);
  if (!id) return reply(null, 401);
  if (
    request.headers.get("x-hisab") !== "1" ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.includes("application/json")
  )
    return reply(null, 403);
  const body = await request.json().catch(() => null);
  if (!validPreferences(body)) return reply(null, 400);
  const { language, calendar, hidden } = body;
  await env.DB.prepare(
    "INSERT INTO display_preferences(owner_id,settings) VALUES(?,?) ON CONFLICT(owner_id) DO UPDATE SET settings=excluded.settings",
  )
    .bind(id, JSON.stringify({ language, calendar, hidden }))
    .run();
  return reply({ ok: true });
}
