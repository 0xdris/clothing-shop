"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "../session.ts";
import { createItem, archiveItem, getItem } from "../../../lib/itemStore.ts";
import { editPiece, markPieceSold, restorePiece, undoOutsideSale } from "../../../lib/catalogEdits.ts";
import { notify } from "../../../lib/notify.ts";
import { saveImage } from "../../../lib/storage.ts";
import { formatMb, MAX_IMAGE_BYTES, MAX_PHOTOS_PER_SAVE, MAX_UPLOAD_BYTES } from "../../../lib/uploadLimits.ts";
import { record } from "../../../lib/activityLog.ts";
import type { Category } from "../../../lib/types.ts";
import { cleanDescription } from "../../../lib/validation.ts";

const CATEGORIES: Category[] = ["shirts", "t-shirts", "jeans", "joggers", "shorts", "pants", "sweatshirts", "caps", "undies"];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "One size"];
const back = (msg: string, kind: "notice" | "error" = "notice") =>
  redirect(`/admin/products?${kind}=${encodeURIComponent(msg)}`);

// Creates a piece, or updates one when an id is given. Any piece can be edited whatever its
// status; the edit never changes the status or the sale record. Photos are added to any already there,
// and photos the seller unticks are removed.
export async function savePiece(formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_products");
  const id = String(formData.get("id") ?? "").trim();

  const name = String(formData.get("name") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const colour = String(formData.get("colour") ?? "").trim();
  const size = String(formData.get("size") ?? "").trim();
  const category = String(formData.get("category") ?? "") as Category;
  const price = Number(formData.get("singlePriceNgn"));
  // A ticked checkbox sends "on"; an unticked one sends nothing, which means false.
  const trending = formData.get("trending") === "on";
  const description = cleanDescription(formData.get("description"));
  if (!description.ok) return back(description.error, "error");

  if (name.length < 2) return back("Give the piece a name.", "error");
  if (!CATEGORIES.includes(category)) return back("Choose a category.", "error");
  if (!SIZES.includes(size)) return back("Choose a size.", "error");
  if (!Number.isInteger(price) || price < 100) return back("Enter a price in naira, for example 9000.", "error");

  const existing = id ? await getItem(id) : undefined;
  if (id && !existing) return back("Piece not found.", "error");

  // Keep photos the seller didn't untick, then add any new uploads.
  const kept = formData.getAll("keepImage").map(String).filter((u) => existing?.imageUrls.includes(u));
  const uploads = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (uploads.length > MAX_PHOTOS_PER_SAVE) return back(`Upload up to ${MAX_PHOTOS_PER_SAVE} photos at a time.`, "error");
  const total = uploads.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_UPLOAD_BYTES) return back(`These photos add up to ${formatMb(total)}. Upload up to ${formatMb(MAX_UPLOAD_BYTES)} per save.`, "error");

  const urls = [...kept];
  for (const file of uploads) {
    if (file.size > MAX_IMAGE_BYTES) return back(`${file.name} is over ${formatMb(MAX_IMAGE_BYTES)}.`, "error");
    const result = await saveImage(file);
    if (!result.ok) return back(result.error, "error");
    urls.push(result.url);
  }
  if (urls.length === 0) return back("Add at least one photo so customers can see the piece.", "error");

  const details = { name, brand, colour, size, category, singlePriceNgn: price, imageUrls: urls, trending, description: description.value };
  if (id) {
    const result = await editPiece(id, details);
    if (!result.ok) return back(result.error, "error");
    if (result.changes.length === 0) return back("No changes to save.");
    await record(admin.name, `Edited ${result.item.name} (${id}, ${result.item.status})`, result.changes);
    return back(result.item.status === "sold" ? "Piece saved. Past orders keep the total they were paid at." : "Piece saved.");
  }
  const created = await createItem(details);
  await record(admin.name, `Added ${name} (${created.id})`);
  return back("Piece added to the shop.");
}

export async function archivePiece(id: string): Promise<void> {
  const admin = await requirePermission("manage_products");
  const item = await getItem(id);
  if (!item) return back("Piece not found.", "error");
  if (item.status !== "available") return back("Only pieces still in stock can be archived.", "error");
  await archiveItem(id);
  await record(admin.name, `Archived ${item.name} (${id})`, [{ field: "Status", from: "available", to: "archived" }]);
  return back("Piece taken off the shop.");
}

// Archived -> available. Only the piece's own status changes.
export async function restorePieceAction(id: string): Promise<void> {
  const admin = await requirePermission("manage_products");
  const result = await restorePiece(id);
  if (!result.ok) return back(result.error, "error");
  await record(admin.name, `Put ${result.item.name} (${id}) back on the shop`, result.changes);
  return back(`${result.item.name} is back on the shop.`);
}

// For a sale made outside the app. Same all-or-nothing check as a confirmed payment, then the
// set rules. Always writes a sale record with the price she received, for the monthly file.
export async function markPieceSoldAction(id: string, formData: FormData): Promise<void> {
  const admin = await requirePermission("manage_products");
  const result = await markPieceSold(id, { orderCode: formData.get("orderCode"), priceNgn: formData.get("priceNgn") }, admin);
  if (!result.ok) return back(result.error, "error");
  const where = result.sale.orderCode ?? "an outside sale with no code";
  await record(admin.name, `Marked ${result.item.name} (${id}) as sold outside the app in ${where}`, result.changes);
  for (const message of result.sets.notices) {
    await record(admin.name, message);
    await notify({ channel: "admin", message });
  }
  const setNote = result.sets.notices.length > 0 ? ` ${result.sets.notices.join(" ")}` : "";
  return back(`${result.item.name} marked as sold (${where}).${setNote}`);
}

// Undo a mistaken outside sale. Order sales are undone by cancelling the order instead.
export async function undoSaleAction(saleId: string): Promise<void> {
  const admin = await requirePermission("manage_products");
  const result = await undoOutsideSale(saleId, admin);
  if (!result.ok) return back(result.error, "error");
  await record(
    admin.name,
    `Undid the sale of ${result.sale.pieceName} (${result.sale.pieceId}), ${result.sale.orderCode ?? "outside sale"}, recorded by ${result.sale.recordedBy}`,
    result.changes,
  );
  for (const message of result.setNotices) {
    await record(admin.name, message);
    await notify({ channel: "admin", message });
  }
  const setNote = result.setNotices.length > 0 ? ` ${result.setNotices.join(" ")}` : "";
  return back(`Sale undone. ${result.item.name} is back on the shop.${setNote}`);
}
