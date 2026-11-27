"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "../session.ts";
import { getAccount, setAccountStatus } from "../../../lib/customers.ts";
import { record } from "../../../lib/activityLog.ts";
import { notify } from "../../../lib/notify.ts";

const back = (msg: string, kind: "notice" | "error" = "notice") =>
  redirect(`/admin/wholesalers?${kind}=${encodeURIComponent(msg)}`);

export async function decideWholesaler(id: string, decision: "approved" | "rejected"): Promise<void> {
  const admin = await requirePermission("approve_wholesalers");
  const account = await getAccount(id);
  if (!account) return back("Account not found.", "error");
  if (account.status !== "pending") return back(`${account.shopName} is already ${account.status}.`, "error");

  await setAccountStatus(id, decision);
  await record(admin.name, `${decision === "approved" ? "Approved" : "Rejected"} wholesale account ${account.shopName}`);
  await notify({
    channel: "customer",
    message: decision === "approved"
      ? `Welcome, ${account.shopName}. Your wholesale prices are now open.`
      : `Thanks for applying, ${account.shopName}. We are not able to open a wholesale account right now.`,
  });
  return back(decision === "approved" ? "Account approved." : "Account rejected.");
}
