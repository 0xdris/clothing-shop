"use server";

// Server actions for the storefront. Prices and availability are always read here,
// never from the browser, so a tampered or stale cart can't change what is charged.
import { expandCart } from "../lib/cart.ts";
import { getItems } from "../lib/itemStore.ts";
import { assignDeliveryDay, releaseTimeForUnpaidOrder } from "../lib/cutoffs.ts";
import { newOrderCode } from "../lib/orderCode.ts";
import { getOrder, saveOrder, updateOrder } from "../lib/orderStore.ts";
import { notify } from "../lib/notify.ts";
import { validateCheckout, type CheckoutInput } from "../lib/validation.ts";
import type { Order } from "../lib/types.ts";
import { currentRetailCustomer, rememberGuestOrder } from "../lib/retailSession.ts";
import { canViewOrder } from "../lib/retailCustomers.ts";

export interface CheckoutState {
  errors?: Partial<Record<keyof CheckoutInput | "bag", string>>;
  orderCode?: string;
}

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const lineIds = formData.getAll("itemId").map(String).filter(Boolean);
  if (lineIds.length === 0) return { errors: { bag: "Your bag is empty." } };

  const cart = await expandCart(lineIds);
  if (!cart.ok) return { errors: { bag: cart.error } };

  const validated = validateCheckout({
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    deliveryAddress: String(formData.get("deliveryAddress") ?? ""),
  });
  if (!validated.ok) return { errors: validated.errors };

  // Signed-in customers get the order on their account. Guests stay guests: no
  // account is needed, and this browser is remembered as the one that placed it.
  const customer = await currentRetailCustomer();

  const now = new Date();
  const items = await getItems(cart.itemIds);
  const order: Order = {
    code: newOrderCode(),
    customerType: "retail",
    ...(customer ? { accountId: customer.id } : {}),
    customerName: validated.value.fullName,
    phone: validated.value.phone,
    deliveryAddress: validated.value.deliveryAddress,
    placedAt: now.toISOString(),
    status: "pending",
    itemIds: cart.itemIds,
    itemNames: cart.itemIds.map((id) => items.get(id)?.name ?? id),
    totalNgn: cart.totalNgn,
    deliveryDay: assignDeliveryDay(now).toISOString(),
    releaseAt: releaseTimeForUnpaidOrder(now).toISOString(),
  };
  await saveOrder(order);
  if (!customer) await rememberGuestOrder(order.code);

  await notify({ channel: "admin", message: `New order ${order.code} for ₦${order.totalNgn}. Awaiting transfer.` });
  return { orderCode: order.code };
}

// Customer clicks "I've paid". This only records the customer's claim. The order
// becomes paid only when the seller confirms the transfer in the admin.
export async function reportPayment(code: string): Promise<void> {
  const order = await getOrder(code);
  if (!order || order.status !== "pending") return;
  // An order on an account can only be acted on by that signed-in account.
  const viewer = await currentRetailCustomer();
  if (!canViewOrder(order, { retailAccountId: viewer?.id ?? null })) return;
  const releaseAt = releaseTimeForUnpaidOrder(new Date(order.placedAt));
  if (Date.now() > releaseAt.getTime()) return; // too late: the order was already released
  await updateOrder(code, { status: "payment_reported" });
  await notify({ channel: "admin", message: `Payment reported for ${code}. Please check the account and confirm.` });
}
