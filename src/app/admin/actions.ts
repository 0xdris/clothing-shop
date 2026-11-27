"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, hashPassword, signSession, verifyPassword } from "../../lib/auth.ts";
import { addStaff, findAdminByName, getAdmin, setPermissions } from "../../lib/adminStore.ts";
import { PERMISSIONS, type Permission } from "../../lib/permissions.ts";
import { getOrder, updateOrder } from "../../lib/orderStore.ts";
import { releaseOverdueOrders } from "../../lib/sweep.ts";
import { sellItems, returnItems, getItems } from "../../lib/itemStore.ts";
import { applySetRulesAfterSale } from "../../lib/catalogEdits.ts";
import { getBundle } from "../../lib/bundleStore.ts";
import { record } from "../../lib/activityLog.ts";
import { notify } from "../../lib/notify.ts";
import { assignDeliveryDay } from "../../lib/cutoffs.ts";
import { currentAdmin, requirePermission } from "./session.ts";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const back = (code: string, notice: string) => redirect(`/admin/orders/${code}?notice=${encodeURIComponent(notice)}`);
const backErr = (code: string, error: string) => redirect(`/admin/orders/${code}?error=${encodeURIComponent(error)}`);

export async function login(_prev: unknown, formData: FormData): Promise<{ error: string } | void> {
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const admin = name ? await findAdminByName(name) : undefined;

  // Same message for an unknown name and a wrong password, so the form can't be used
  // to discover which names have accounts.
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return { error: "That name and password don't match. Check them and try again." };
  }

  (await cookies()).set(SESSION_COOKIE, signSession(admin.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  await record(admin.name, "Signed in");
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const admin = await currentAdmin();
  if (admin) await record(admin.name, "Signed out");
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}

export async function confirmPayment(code: string): Promise<void> {
  const admin = await requirePermission("confirm_payments");
  await releaseOverdueOrders();

  const order = await getOrder(code);
  if (!order) return backErr(code, "Order not found.");
  if (order.status === "released") return backErr(code, "This order was released because the cutoff passed. Ask the customer to order again.");
  if (order.status !== "pending" && order.status !== "payment_reported") return backErr(code, `This order is already ${order.status}.`);

  const paidAt = new Date().toISOString();

  if (order.customerType === "wholesale") {
    // Wholesale bundles are filled by hand, so there are no specific pieces to lock here.
    await updateOrder(code, { status: "paid", paidAt });
    const lines = (await Promise.all(
      (order.bundleLines ?? []).map(async (l) => `${l.quantity} × ${(await getBundle(l.bundleId))?.name ?? l.bundleId}`),
    )).join(", ");
    await record(admin.name, `Confirmed wholesale payment for ${code} (${naira.format(order.totalNgn)})`);
    await notify({ channel: "admin", message: `Wholesale ${code} paid. Pack: ${lines}.` });
    await notify({ channel: "customer", message: `Payment received for ${code}. Thank you.` });
    return back(code, "Wholesale payment confirmed. Pack the bundles.");
  }

  // First confirmed payment wins: every piece must still be free.
  const result = await sellItems(order.itemIds, code);
  if (!result.ok) {
    const items = await getItems(result.conflicts);
    const names = result.conflicts.map((id) => items.get(id)?.name ?? id).join(", ");
    return backErr(code, `${names} already sold to another order. Cancel this order and refund the transfer, or swap the piece.`);
  }

  // Apply the set rules. Two or more pieces from a set removes the set and the admin
  // hears which pieces went and which are back on the shelf. One piece keeps the set
  // live and the admin decides what to do with it.
  for (const message of (await applySetRulesAfterSale(order.itemIds, code)).notices) {
    await notify({ channel: "admin", message });
  }

  await updateOrder(code, { status: "paid", paidAt });
  await record(admin.name, `Confirmed payment for ${code} (${naira.format(order.totalNgn)})`);
  const day = new Date(order.deliveryDay ?? assignDeliveryDay(new Date()).toISOString());
  await notify({
    channel: "customer",
    message: `Payment received for ${code}. Delivery: ${day.toDateString()}. Thank you.`,
  });
  return back(code, "Payment confirmed.");
}

export async function markShipped(code: string): Promise<void> {
  const admin = await requirePermission("mark_shipped");
  const order = await getOrder(code);
  if (!order) return backErr(code, "Order not found.");
  if (order.status !== "paid") return backErr(code, "Only paid orders can be marked shipped.");
  await updateOrder(code, { status: "shipped" });
  await record(admin.name, `Marked ${code} shipped`);
  await notify({ channel: "customer", message: `Your order ${code} is on its way.` });
  return back(code, "Marked as shipped.");
}

export async function cancelOrder(code: string): Promise<void> {
  const admin = await requirePermission("cancel_orders");
  const order = await getOrder(code);
  if (!order) return backErr(code, "Order not found.");
  if (order.status === "shipped") return backErr(code, "A shipped order can't be cancelled here.");

  // If the transfer was already confirmed, the pieces go back on the shelf.
  if (order.status === "paid") await returnItems(order.itemIds);
  await updateOrder(code, { status: "cancelled" });
  await record(admin.name, `Cancelled ${code}${order.status === "paid" ? " and returned its pieces to stock" : ""}`);
  await notify({ channel: "customer", message: `Order ${code} has been cancelled.` });
  return back(code, "Order cancelled.");
}

export async function createStaff(formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_admins");
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (name.length < 2 || password.length < 10) redirect(`/admin/team?error=${encodeURIComponent("Use a name and a password of at least 10 characters.")}`);
  if (await findAdminByName(name)) redirect(`/admin/team?error=${encodeURIComponent("Someone already has that name.")}`);
  await addStaff(name, hashPassword(password));
  await record(admin.name, `Added staff account ${name}`);
  redirect("/admin/team?notice=Staff%20account%20added.");
}

// Owner-only toggle. The owner's own access can't be changed here.
export async function togglePermission(userId: string, permission: string): Promise<void> {
  const admin = await requirePermission("manage_admins");
  const target = await getAdmin(userId);
  if (!target || target.role !== "staff") redirect("/admin/team?error=Only%20staff%20access%20can%20be%20changed.");
  if (!(PERMISSIONS as readonly string[]).includes(permission)) redirect("/admin/team");

  const perm = permission as Permission;
  const has = target.permissions.includes(perm);
  const next = has ? target.permissions.filter((p) => p !== perm) : [...target.permissions, perm];
  await setPermissions(userId, next);
  await record(admin.name, `${has ? "Removed" : "Gave"} "${perm}" ${has ? "from" : "to"} ${target.name}`);
  redirect("/admin/team?notice=Access%20updated.");
}
