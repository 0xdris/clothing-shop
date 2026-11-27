// Retail sessions and guest-order proof, both in signed httpOnly cookies.
//
// - "retail_session" holds a signed "retail:<accountId>". The prefix means a wholesale
//   or admin token (which sign a bare id) can never pass as a retail session, even
//   though all three use the same signing helper.
// - "guest_orders" holds a signed list of the order codes this browser placed as a guest.
//   It is the proof needed to save an order to a new account, so knowing an order code
//   is not enough to claim someone else's order.
import { signSession, verifySession, SESSION_MAX_AGE_SECONDS } from "./auth.ts";
import { getRetailAccount, type RetailAccount } from "./retailCustomers.ts";

export const RETAIL_COOKIE = "retail_session";
export const GUEST_ORDERS_COOKIE = "guest_orders";
const RETAIL_PREFIX = "retail:";
const GUEST_PREFIX = "guest:";
const MAX_REMEMBERED_ORDERS = 10;

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};

// The test suite runs server actions in plain Node, where there is no request and
// "next/headers" can't even be loaded. Both cases mean "no cookies", so the visitor is
// treated as a guest. Any other error is rethrown: Next.js uses thrown signals to
// detect dynamic pages, and swallowing those would break rendering.
async function cookieStore() {
  let headers: typeof import("next/headers");
  try {
    headers = await import("next/headers");
  } catch {
    return null; // plain Node: no Next.js runtime
  }
  try {
    return await headers.cookies();
  } catch (e) {
    if (e instanceof Error && e.message.includes("outside a request scope")) return null;
    throw e;
  }
}

export async function currentRetailCustomer(): Promise<RetailAccount | null> {
  const store = await cookieStore();
  const value = verifySession(store?.get(RETAIL_COOKIE)?.value);
  if (!value?.startsWith(RETAIL_PREFIX)) return null;
  return (await getRetailAccount(value.slice(RETAIL_PREFIX.length))) ?? null;
}

export async function startRetailSession(accountId: string): Promise<void> {
  (await cookieStore())?.set(RETAIL_COOKIE, signSession(RETAIL_PREFIX + accountId), cookieOptions);
}

export async function endRetailSession(): Promise<void> {
  (await cookieStore())?.delete(RETAIL_COOKIE);
}

// Order codes this browser placed as a guest, newest last. Empty if the cookie is
// missing, tampered with or expired.
export async function guestOrderCodes(): Promise<string[]> {
  const store = await cookieStore();
  const value = verifySession(store?.get(GUEST_ORDERS_COOKIE)?.value);
  if (!value?.startsWith(GUEST_PREFIX)) return [];
  return value.slice(GUEST_PREFIX.length).split(",").filter((c) => /^ORD-\d{6}$/.test(c));
}

export async function rememberGuestOrder(code: string): Promise<void> {
  const store = await cookieStore();
  if (!store) return;
  const codes = [...(await guestOrderCodes()).filter((c) => c !== code), code].slice(-MAX_REMEMBERED_ORDERS);
  store.set(GUEST_ORDERS_COOKIE, signSession(GUEST_PREFIX + codes.join(",")), cookieOptions);
}

// Once orders are on an account the browser no longer needs to prove it placed them.
export async function forgetGuestOrders(codes: string[]): Promise<void> {
  const store = await cookieStore();
  if (!store) return;
  const left = (await guestOrderCodes()).filter((c) => !codes.includes(c));
  if (left.length) store.set(GUEST_ORDERS_COOKIE, signSession(GUEST_PREFIX + left.join(",")), cookieOptions);
  else store.delete(GUEST_ORDERS_COOKIE);
}
