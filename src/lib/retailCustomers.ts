// Retail customer accounts. Optional: retail customers can always check out as guests.
// Kept apart from wholesale accounts (src/lib/customers.ts): different store, different
// id prefix, different session cookie. Stored in the "retail_accounts" collection.
// The sign-in attempt counts stay in memory (see the TODO in app/account/actions.ts).
//
// Only delivery details are stored. Never card or bank details.
import { hashPassword, verifyPassword } from "./auth.ts";
import { collection, isDuplicateKey, NO_ID } from "./db.ts";
import { normalisePhone } from "./validation.ts";
import { getOrder, listOrders, updateOrder } from "./orderStore.ts";
import type { Order } from "./types.ts";

export interface RetailAccount {
  id: string;
  name: string;
  phone: string; // canonical +234 form, unique per account
  email?: string; // lower case, unique per account when given
  defaultAddress: string;
  passwordHash: string;
  createdAt: string;
}

export const MIN_PASSWORD_LENGTH = 10;

// The one message for every failed sign-in, whether the account exists or not.
export const SIGN_IN_FAILED = "That email or phone number and password don't match.";
export const SIGN_IN_LIMITED = "Too many attempts. Wait 15 minutes, then try again.";
// The one message when an account can't be created because the phone or email is
// already used. It doesn't say which, or that an account exists.
export const SIGN_UP_FAILED = "We couldn't create an account with these details. If you've signed up before, sign in instead.";

const g = globalThis as unknown as { __retailAttempts?: Map<string, number[]> };
const accounts = () => collection<RetailAccount>("retail_accounts");

const normaliseEmail = (raw: string) => raw.trim().toLowerCase();
const isEmail = (raw: string) => /^\S+@\S+\.\S+$/.test(raw.trim());

// Sign-in accepts an email or a phone number. Returns the key used to look it up.
function loginKey(identifier: string): string | null {
  if (isEmail(identifier)) return `email:${normaliseEmail(identifier)}`;
  const phone = normalisePhone(identifier);
  return phone ? `phone:${phone}` : null;
}

async function findByKey(key: string): Promise<RetailAccount | undefined> {
  const [kind, value] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  return (await (await accounts()).findOne(kind === "email" ? { email: value } : { phone: value }, NO_ID)) ?? undefined;
}

export async function getRetailAccount(id: string): Promise<RetailAccount | undefined> {
  return (await (await accounts()).findOne({ id }, NO_ID)) ?? undefined;
}

export type NewAccountInput = { name: string; phone: string; email?: string; defaultAddress: string; password: string };
export type NewAccountResult =
  | { ok: true; account: RetailAccount }
  | { ok: false; fieldErrors?: Record<string, string>; error?: string };

// Retail accounts are approved straight away; there is no review step.
export async function createRetailAccount(input: NewAccountInput): Promise<NewAccountResult> {
  const fieldErrors: Record<string, string> = {};
  const name = input.name.trim();
  const phone = normalisePhone(input.phone);
  const email = input.email?.trim() ? normaliseEmail(input.email) : undefined;
  const defaultAddress = input.defaultAddress.trim();
  if (name.length < 2) fieldErrors.name = "Enter your name.";
  if (!phone) fieldErrors.phone = "Enter a Nigerian number, like 0801 234 5678.";
  if (email !== undefined && !isEmail(email)) fieldErrors.email = "Enter a valid email address, or leave it empty.";
  if (defaultAddress.length < 10) fieldErrors.defaultAddress = "Enter a full delivery address, including the area.";
  if (input.password.length < MIN_PASSWORD_LENGTH) fieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const account: RetailAccount = {
    id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    phone: phone!,
    email,
    defaultAddress,
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };
  // The unique indexes on phone and email decide, so two sign-ups can't share either.
  try {
    await (await accounts()).insertOne({ ...account });
  } catch (e) {
    if (isDuplicateKey(e)) return { ok: false, error: SIGN_UP_FAILED };
    throw e;
  }
  return { ok: true, account };
}

// ---------- Sign-in, with a per-identifier rate limit ----------

const attempts = (g.__retailAttempts ??= new Map());
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

// Checked against when the account doesn't exist, so a wrong email takes as long as
// a wrong password and timing can't reveal which accounts exist.
const DUMMY_HASH = hashPassword("not-a-real-password-used-for-timing-only");

export type SignInResult = { ok: true; account: RetailAccount } | { ok: false; error: string };

export async function signInRetail(identifier: string, password: string, now = Date.now()): Promise<SignInResult> {
  // Unrecognisable input still goes through the limit, keyed on its raw text.
  const key = loginKey(identifier) ?? `raw:${identifier.trim().toLowerCase()}`;
  const recent = (attempts.get(key) ?? []).filter((t: number) => now - t < WINDOW_MS);
  if (recent.length >= MAX_FAILURES) {
    attempts.set(key, recent);
    return { ok: false, error: SIGN_IN_LIMITED };
  }

  const account = key.startsWith("raw:") ? undefined : await findByKey(key);
  const passwordOk = verifyPassword(password, account?.passwordHash ?? DUMMY_HASH);
  if (!account || !passwordOk) {
    attempts.set(key, [...recent, now]);
    return { ok: false, error: SIGN_IN_FAILED };
  }
  attempts.delete(key);
  return { ok: true, account };
}

// ---------- Orders and who may see them ----------

// Orders that belong to this retail account, newest first. Wholesale orders also carry
// an accountId, so the customer type is checked too.
export async function listOrdersForAccount(accountId: string): Promise<Order[]> {
  return (await listOrders()).filter((o) => o.customerType === "retail" && o.accountId === accountId);
}

// The rule for the order page and its actions:
// - A retail order linked to an account is visible only to that signed-in account.
// - A guest order (no account) is visible to whoever holds its code, as before.
// - Wholesale orders keep their existing behaviour.
export function canViewOrder(order: Order, viewer: { retailAccountId: string | null }): boolean {
  if (order.customerType === "retail" && order.accountId) return order.accountId === viewer.retailAccountId;
  return true;
}

// Links a guest order to an account. Only guest retail orders can be linked, and only
// when the caller has proved this browser placed them (claimedCodes come from the
// signed guest-orders cookie, never from the form).
export async function linkGuestOrder(code: string, accountId: string, claimedCodes: string[]): Promise<boolean> {
  const order = await getOrder(code);
  if (!order || order.customerType !== "retail" || order.accountId) return false;
  if (!claimedCodes.includes(order.code)) return false;
  await updateOrder(order.code, { accountId });
  return true;
}

// Earlier guest orders this browser placed with the account's phone number. Matching on
// phone alone isn't safe (anyone can type someone else's number at checkout), so the
// order must also be one this browser placed.
export async function linkableGuestOrders(account: RetailAccount, claimedCodes: string[]): Promise<Order[]> {
  return (await Promise.all(claimedCodes.map((c) => getOrder(c))))
    .filter((o): o is Order => Boolean(o && o.customerType === "retail" && !o.accountId && o.phone === account.phone));
}

// The "Save your details" step on the confirmation page: creates the account from the
// order's own delivery details and links that order to it.
export async function createAccountFromGuestOrder(
  code: string,
  input: { password: string; email?: string },
  claimedCodes: string[],
): Promise<NewAccountResult> {
  const order = await getOrder(code);
  if (!order || order.customerType !== "retail" || order.accountId || !claimedCodes.includes(order.code)) {
    return { ok: false, error: "This order can't be saved to a new account from here." };
  }
  const result = await createRetailAccount({
    name: order.customerName,
    phone: order.phone,
    email: input.email,
    defaultAddress: order.deliveryAddress,
    password: input.password,
  });
  if (result.ok) await linkGuestOrder(order.code, result.account.id, claimedCodes);
  return result;
}
