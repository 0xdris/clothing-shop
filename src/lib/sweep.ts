// Releases unpaid orders once their cutoff has passed. Items were never sold for
// unpaid orders, so releasing just closes the order and frees the claim on the piece.
//
// Runs whenever the admin Orders page loads and before a payment is confirmed, so a late
// payment is always refused in time. A Vercel Cron Job also calls it once a day through
// app/api/cron/release-orders (see vercel.json), so orders still close overnight when nobody
// opens the admin. There is no timer inside the server: on Vercel, functions only run on demand.
import { listOrders, updateOrder } from "./orderStore.ts";
import { releaseTimeForUnpaidOrder } from "./cutoffs.ts";

export async function releaseOverdueOrders(now = new Date()): Promise<string[]> {
  const released: string[] = [];
  for (const order of await listOrders()) {
    if (order.status !== "pending" && order.status !== "payment_reported") continue;
    const releaseAt = releaseTimeForUnpaidOrder(new Date(order.placedAt));
    if (now.getTime() > releaseAt.getTime()) {
      await updateOrder(order.code, { status: "released", releaseAt: releaseAt.toISOString() });
      released.push(order.code);
    }
  }
  return released;
}
