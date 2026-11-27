// Wholesale accounts. A wholesaler can sign up, but sees wholesale prices only after
// the admin approves the account. Stored in the "wholesale_accounts" collection.
import { hashPassword } from "./auth.ts";
import { collection, isDuplicateKey, NO_ID } from "./db.ts";

export interface WholesaleAccount {
  id: string;
  shopName: string;
  fullName: string;
  phone: string;
  email: string;
  location: string;
  passwordHash: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

const accounts = () => collection<WholesaleAccount>("wholesale_accounts");

export async function createAccount(data: Omit<WholesaleAccount, "id" | "status" | "createdAt" | "passwordHash"> & { password: string }): Promise<WholesaleAccount | "exists"> {
  const email = data.email.trim().toLowerCase();
  const account: WholesaleAccount = {
    id: `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    shopName: data.shopName,
    fullName: data.fullName,
    phone: data.phone,
    email,
    location: data.location,
    passwordHash: hashPassword(data.password),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  // The unique index on email decides, so two sign-ups with one email can't both succeed.
  try {
    await (await accounts()).insertOne({ ...account });
  } catch (e) {
    if (isDuplicateKey(e)) return "exists";
    throw e;
  }
  return account;
}

export async function findAccountByEmail(email: string): Promise<WholesaleAccount | undefined> {
  return (await (await accounts()).findOne({ email: email.trim().toLowerCase() }, NO_ID)) ?? undefined;
}

export async function getAccount(id: string): Promise<WholesaleAccount | undefined> {
  return (await (await accounts()).findOne({ id }, NO_ID)) ?? undefined;
}

export async function listAccounts(status?: WholesaleAccount["status"]): Promise<WholesaleAccount[]> {
  return (await accounts()).find(status ? { status } : {}, NO_ID).sort({ _id: 1 }).toArray();
}

export async function setAccountStatus(id: string, status: WholesaleAccount["status"]): Promise<void> {
  await (await accounts()).updateOne({ id }, { $set: { status } });
}
