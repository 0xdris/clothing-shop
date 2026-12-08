// Releases unpaid orders whose cutoff has passed. Called by a Vercel Cron Job (vercel.json),
// so orders close overnight even when nobody opens the admin.
//
// Vercel sends "Authorization: Bearer <CRON_SECRET>" when the CRON_SECRET environment
// variable is set on the project. Anything else is refused, and the route stays shut if the
// secret isn't configured, so nobody else can trigger it.
import { timingSafeEqual } from "node:crypto";
import { releaseOverdueOrders } from "../../../../lib/sweep.ts";

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request): Promise<Response> {
  if (!authorised(request)) return new Response("Not allowed", { status: 401 });
  const released = await releaseOverdueOrders();
  return Response.json({ released: released.length }, { headers: { "Cache-Control": "no-store" } });
}
