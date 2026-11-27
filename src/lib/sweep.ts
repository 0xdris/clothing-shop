// Releases unpaid orders once their cutoff has passed. Items were never sold for
// unpaid orders, so releasing just closes the order and frees the claim on the piece.
//
// Runs whenever an admin page loads and before a payment is confirmed. That covers
// the seller's working hours. A scheduled job should run it too once hosting is set up,
// so orders still close overnight.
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
