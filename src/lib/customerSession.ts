// Wholesale sign-in uses its own cookie, so an admin session and a customer session
// can't be confused for each other.
import { cookies } from "next/headers";
import { signSession, verifySession, SESSION_MAX_AGE_SECONDS } from "./auth.ts";
import { getAccount, type WholesaleAccount } from "./customers.ts";

export const WHOLESALE_COOKIE = "wholesale_session";

export async function currentWholesaler(): Promise<WholesaleAccount | null> {
  const token = (await cookies()).get(WHOLESALE_COOKIE)?.value;
  const id = verifySession(token);
  return id ? (await getAccount(id)) ?? null : null;
}

export async function startWholesaleSession(accountId: string): Promise<void> {
  (await cookies()).set(WHOLESALE_COOKIE, signSession(accountId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
