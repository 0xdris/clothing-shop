"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "../../lib/auth.ts";
import { createAccount, findAccountByEmail } from "../../lib/customers.ts";
import { currentWholesaler, startWholesaleSession, WHOLESALE_COOKIE } from "../../lib/customerSession.ts";
import { canPlaceWholesaleOrder, showWholesalePrices } from "../../lib/wholesale.ts";
import { listBundles } from "../../lib/bundleStore.ts";
import { newOrderCode } from "../../lib/orderCode.ts";
import { saveOrder } from "../../lib/orderStore.ts";
import { assignDeliveryDay, releaseTimeForUnpaidOrder } from "../../lib/cutoffs.ts";
import { notify } from "../../lib/notify.ts";
import type { Order } from "../../lib/types.ts";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function signUpWholesaler(_prev: FormState, formData: FormData): Promise<FormState> {
  const v = (k: string) => String(formData.get(k) ?? "").trim();
  const fieldErrors: Record<string, string> = {};
  if (v("shopName").length < 2) fieldErrors.shopName = "Enter your shop or business name.";
  if (v("fullName").length < 2) fieldErrors.fullName = "Enter your full name.";
  if (!/^(\+?234|0)\d{10}$/.test(v("phone").replace(/[\s()-]/g, ""))) fieldErrors.phone = "Enter a Nigerian phone number.";
  if (!/^\S+@\S+\.\S+$/.test(v("email"))) fieldErrors.email = "Enter a valid email address.";
  if (v("location").length < 3) fieldErrors.location = "Enter the city or area you sell from.";
  if (String(formData.get("password") ?? "").length < 10) fieldErrors.password = "Use at least 10 characters.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const account = await createAccount({
    shopName: v("shopName"),
    fullName: v("fullName"),
    phone: v("phone"),
    email: v("email"),
    location: v("location"),
    password: String(formData.get("password")),
  });
  if (account === "exists") return { error: "An account with that email already exists. Sign in instead." };

  await notify({ channel: "admin", message: `New wholesale application: ${account.shopName} (${account.location}).` });
  await startWholesaleSession(account.id);
  redirect("/wholesale");
}

export async function logInWholesaler(_prev: FormState, formData: FormData): Promise<FormState> {
  const account = await findAccountByEmail(String(formData.get("email") ?? ""));
  // Same message for an unknown email and a wrong password, so accounts can't be discovered.
  if (!account || !verifyPassword(String(formData.get("password") ?? ""), account.passwordHash)) {
    return { error: "That email and password don't match." };
  }
  await startWholesaleSession(account.id);
  redirect("/wholesale");
}

export async function logOutWholesaler(): Promise<void> {
  (await cookies()).delete(WHOLESALE_COOKIE);
  redirect("/wholesale");
}

// Wholesale orders: the account must be approved, the minimum must be met, and every bundle
// must be in stock. Prices are read from the bundle store, never from the form.
export async function placeWholesaleOrder(_prev: FormState, formData: FormData): Promise<FormState & { orderCode?: string }> {
  const account = await currentWholesaler();
  if (!account || !showWholesalePrices({ type: "wholesale", approved: account.status === "approved" })) {
    return { error: "Wholesale ordering opens once your account is approved." };
  }

  const address = String(formData.get("deliveryAddress") ?? "").trim();
  if (address.length < 10) return { error: "Enter the full delivery address." };

  const lines: { bundleId: string; quantity: number }[] = [];
  let pieces = 0;
  let total = 0;
  for (const bundle of await listBundles(true)) {
    const qty = Math.max(0, Math.floor(Number(formData.get(`qty_${bundle.id}`)) || 0));
    if (qty === 0) continue;
    if (bundle.archived) return { error: `${bundle.name} is no longer offered. Take it out of your order and try again.` };
    if (!bundle.inStock) return { error: `${bundle.name} has just sold out. Take it out of your order and try again.` };
    lines.push({ bundleId: bundle.id, quantity: qty });
    pieces += qty * bundle.pieces;
    total += qty * bundle.pricePerBundleNgn;
  }
  if (lines.length === 0) return { error: "Choose at least one bundle." };
  if (!canPlaceWholesaleOrder(pieces)) return { error: `The minimum order is 12 pieces. This order has ${pieces}.` };

  const now = new Date();
  const order: Order = {
    code: newOrderCode(),
    customerType: "wholesale",
    customerName: account.fullName,
    phone: account.phone,
    deliveryAddress: address,
    placedAt: now.toISOString(),
    status: "pending",
    itemIds: [],
    bundleLines: lines,
    accountId: account.id,
    totalNgn: total,
    deliveryDay: assignDeliveryDay(now).toISOString(),
    releaseAt: releaseTimeForUnpaidOrder(now).toISOString(),
  };
  await saveOrder(order);
  await notify({ channel: "admin", message: `New wholesale order ${order.code} from ${account.shopName}: ${pieces} pieces, ₦${total}.` });
  redirect(`/orders/${order.code}`);
}

