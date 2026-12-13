import { env } from "cloudflare:workers";
import { api } from "../../../lib/api";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return api(env.DB, request);
}
export async function POST(request: Request) {
  return api(env.DB, request);
}
