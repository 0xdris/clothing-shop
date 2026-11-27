"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "../session.ts";
import { getItem } from "../../../lib/itemStore.ts";
import { createSet, listSets } from "../../../lib/setStore.ts";
import { archiveSet, editSet, restoreSet } from "../../../lib/catalogEdits.ts";
import { cleanDescription } from "../../../lib/validation.ts";
import { record } from "../../../lib/activityLog.ts";

const back = (msg: string, kind: "notice" | "error" = "notice") =>
  redirect(`/admin/sets?${kind}=${encodeURIComponent(msg)}`);

// A piece belongs to one live set at most, so a set can't promise a shirt that's already promised.
export async function createRetailSet(formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_sets");
  const name = String(formData.get("name") ?? "").trim();
  const price = Number(formData.get("setPriceNgn"));
  const itemIds = formData.getAll("itemId").map(String);

  if (name.length < 2) return back("Give the set a name.", "error");
  if (itemIds.length < 2) return back("A set needs at least two pieces.", "error");
  if (!Number.isInteger(price) || price < 100) return back("Enter the set price in naira.", "error");
  const description = cleanDescription(formData.get("description"));
  if (!description.ok) return back(description.error, "error");

  const liveSets = await listSets();
  for (const id of itemIds) {
    const item = await getItem(id);
    if (!item || item.status !== "available") return back(`${item?.name ?? "A piece"} is not available any more.`, "error");
    if (liveSets.some((s) => s.itemIds.includes(id))) return back(`${item.name} is already in another set.`, "error");
  }

  const set = await createSet(name, itemIds, price, description.value);
  await record(admin.name, `Built set "${set.name}" (${itemIds.length} pieces, ₦${price})`);
  return back("Set published.");
}

// Edits a set's name, price, description and pieces. Live or archived sets can be edited.
export async function saveSet(id: string, formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_sets");
  const description = cleanDescription(formData.get("description"));
  if (!description.ok) return back(description.error, "error");
  const result = await editSet(id, {
    name: String(formData.get("name") ?? ""),
    setPriceNgn: Number(formData.get("setPriceNgn")),
    itemIds: formData.getAll("itemId").map(String),
    description: description.value,
  });
  if (!result.ok) return back(result.error, "error");
  if (result.changes.length === 0) return back("No changes to save.");
  await record(admin.name, `Edited set "${result.set.name}" (${id})`, result.changes);
  const warn = result.warnings.length > 0 ? ` Heads up: ${result.warnings.join(" ")}` : "";
  return back(`Set saved. Orders already placed keep the price they were placed at.${warn}`);
}

export async function archiveRetailSet(id: string): Promise<void> {
  const admin = await requirePermission("manage_sets");
  const result = await archiveSet(id);
  if (!result.ok) return back(result.error, "error");
  await record(admin.name, `Took set "${result.set.name}" (${id}) off the shop`, result.changes);
  return back("Set taken off the shop.");
}

export async function restoreRetailSet(id: string): Promise<void> {
  const admin = await requirePermission("manage_sets");
  const result = await restoreSet(id);
  if (!result.ok) return back(result.error, "error");
  await record(admin.name, `Put set "${result.set.name}" (${id}) back on the shop`, result.changes);
  return back(`"${result.set.name}" is back on the shop.`);
}
