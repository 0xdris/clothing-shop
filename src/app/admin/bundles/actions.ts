"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "../session.ts";
import { createBundle } from "../../../lib/bundleStore.ts";
import { editBundle, setBundleArchived } from "../../../lib/catalogEdits.ts";
import { record } from "../../../lib/activityLog.ts";
import { cleanDescription } from "../../../lib/validation.ts";

const back = (msg: string, kind: "notice" | "error" = "notice") =>
  redirect(`/admin/bundles?${kind}=${encodeURIComponent(msg)}`);

export async function saveBundle(formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_bundles");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const pieces = Number(formData.get("pieces"));
  const price = Number(formData.get("pricePerBundleNgn"));

  if (name.length < 2) return back("Give the bundle a name.", "error");
  if (!Number.isInteger(pieces) || pieces < 1) return back("Enter how many pieces are in one bundle.", "error");
  if (!Number.isInteger(price) || price < 100) return back("Enter the bundle price in naira.", "error");
  const description = cleanDescription(formData.get("description"));
  if (!description.ok) return back(description.error, "error");

  if (id) {
    const result = await editBundle(id, { name, pieces, pricePerBundleNgn: price, inStock: formData.get("inStock") === "on", description: description.value });
    if (!result.ok) return back(result.error, "error");
    if (result.changes.length === 0) return back("No changes to save.");
    await record(admin.name, `Updated bundle ${result.bundle.name} (${id})`, result.changes);
    return back("Bundle saved. Orders already placed keep their totals.");
  }
  await createBundle({ name, pieces, pricePerBundleNgn: price, inStock: true, description: description.value });
  await record(admin.name, `Added bundle ${name}`);
  return back("Bundle added.");
}

// The admin marks a bundle out of stock when she has no more pieces for it.
export async function setBundleStock(id: string, inStock: boolean): Promise<void> {
  const admin = await requirePermission("manage_bundles");
  const result = await editBundle(id, { inStock });
  if (!result.ok) return back(result.error, "error");
  await record(admin.name, `${result.bundle.name} marked ${inStock ? "in stock" : "out of stock"}`, result.changes);
  return back(inStock ? "Marked in stock." : "Marked out of stock.");
}

// Archiving hides a bundle from wholesalers but keeps it for past orders. It can be brought back.
export async function setBundleArchivedAction(id: string, archived: boolean): Promise<void> {
  const admin = await requirePermission("manage_bundles");
  const result = await setBundleArchived(id, archived);
  if (!result.ok) return back(result.error, "error");
  await record(admin.name, `${archived ? "Archived" : "Brought back"} bundle ${result.bundle.name} (${id})`, result.changes);
  return back(archived ? `${result.bundle.name} archived. Wholesalers no longer see it.` : `${result.bundle.name} is back on the wholesale page.`);
}
