import { env } from "cloudflare:workers";
import { load, commit } from "../../../lib/store";
import type { Action } from "../../../lib/ledger";

export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

// One shared shop, protected by the hosting platform's owner-only sign-in.
// Never change this deployment to public access without adding authorization.
export async function GET() {
  return reply(await load(env.DB));
}
export async function POST(request: Request) {
  if (
    request.headers.get("x-hisab") !== "1" ||
    !request.headers.get("content-type")?.includes("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ error: "Open the private app to save." }, 403);
  const { rev, action } = (await request.json()) as { rev: number; action: Action };
  const shop = await load(env.DB);
  const conflict = () =>
    reply(
      {
        error:
          "The shop changed on another device. Close this form and refresh to check the latest stock.",
      },
      409,
    );
  if (rev !== shop.rev) return conflict();
  try {
    const next = await commit(env.DB, shop, action);
    return next ? reply(next) : conflict();
  } catch (e) {
    if (e instanceof Error && !/D1_|SQLITE|database/i.test(e.message) && !(e instanceof TypeError))
      return reply({ error: e.message }, 400);
    return reply({ error: "Save failed. Refresh the shop and check this entry before retrying." }, 500);
  }
}
