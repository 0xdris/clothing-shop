"use server";

// Retail account actions. Every check happens here on the server: who is signed in,
// which orders this browser placed, and which orders an account may see.
import { redirect } from "next/navigation";
import {
  createAccountFromGuestOrder,
  createRetailAccount,
  linkableGuestOrders,
  linkGuestOrder,
  signInRetail,
} from "../../lib/retailCustomers.ts";
import {
  currentRetailCustomer,
  endRetailSession,
  forgetGuestOrders,
  guestOrderCodes,
  startRetailSession,
} from "../../lib/retailSession.ts";

export interface AccountFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

// Only send people back to pages on this site that make sense after signing in,
// so the sign-in form can't be used to bounce someone to another website.
function safeNext(raw: FormDataEntryValue | null): string {
  const next = String(raw ?? "");
  return /^\/orders\/ORD-\d{6}$/.test(next) || next === "/account" || next === "/checkout" ? next : "/account";
}

export async function signUpRetail(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const v = (k: string) => String(formData.get(k) ?? "");
  const result = await createRetailAccount({
    name: v("name"),
    phone: v("phone"),
    email: v("email"),
    defaultAddress: v("defaultAddress"),
    password: v("password"),
  });
  if (!result.ok) return { error: result.error, fieldErrors: result.fieldErrors };
  await startRetailSession(result.account.id);
  redirect("/account?welcome=1");
}

export async function logInRetail(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  // TODO(security): this limits attempts per email or phone number (5 per 15 minutes),
  // in memory. Before launch, also limit per IP address and keep the counts somewhere
  // that survives restarts and is shared between server instances.
  const result = await signInRetail(String(formData.get("identifier") ?? ""), String(formData.get("password") ?? ""));
  if (!result.ok) return { error: result.error };
  await startRetailSession(result.account.id);
  redirect(safeNext(formData.get("next")));
}

export async function logOutRetail(): Promise<void> {
  await endRetailSession();
  redirect("/account/login?signedOut=1");
}

// "Save your details for next time?" on the order confirmation page. The order's own
// name, phone and address become the account's details; the customer adds a password.
export async function saveDetailsFromOrder(code: string, _prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (await currentRetailCustomer()) return { error: "You're already signed in, so this order is on your account." };
  const claimed = await guestOrderCodes();
  const result = await createAccountFromGuestOrder(
    code,
    { password: String(formData.get("password") ?? ""), email: String(formData.get("email") ?? "") },
    claimed,
  );
  if (!result.ok) return { error: result.error, fieldErrors: result.fieldErrors };
  await startRetailSession(result.account.id);
  await forgetGuestOrders([code]);
  redirect(`/account?saved=${encodeURIComponent(code)}`);
}

// Adds earlier guest orders from this browser that used the account's phone number.
export async function linkEarlierOrders(): Promise<void> {
  const account = await currentRetailCustomer();
  if (!account) redirect("/account/login");
  const claimed = await guestOrderCodes();
  const linked: string[] = [];
  for (const o of await linkableGuestOrders(account, claimed)) {
    if (await linkGuestOrder(o.code, account.id, claimed)) linked.push(o.code);
  }
  await forgetGuestOrders(linked);
  redirect(`/account?linked=${linked.length}`);
}
