"use client";

// The add/edit piece dialog. Uses the native <dialog> element, so focus is trapped,
// Escape closes it, and screen readers announce it correctly without extra code.
import { useEffect, useRef, useState } from "react";
import { savePiece } from "../../app/admin/products/actions.ts";
import type { Category, Item } from "../../lib/types.ts";
import { SafeImage } from "../SafeImage.tsx";
import { MAX_DESCRIPTION_LENGTH } from "../../lib/validation.ts";
import { compressPhoto } from "../../lib/compressPhoto.ts";
import { formatMb, MAX_IMAGE_BYTES, MAX_PHOTOS_PER_SAVE, MAX_UPLOAD_BYTES } from "../../lib/uploadLimits.ts";

const CATEGORIES: Category[] = ["shirts", "t-shirts", "jeans", "joggers", "shorts", "pants", "sweatshirts", "caps", "undies"];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "One size"];

export function PieceDialog({ piece, open, onClose }: { piece: Item | null; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pickId = useRef(0);
  const [previews, setPreviews] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [kept, setKept] = useState<string[]>(piece?.imageUrls ?? []);

  // Open and close the native dialog from React state.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Reset the photo state whenever a different piece (or a new one) is opened.
  useEffect(() => {
    setKept(piece?.imageUrls ?? []);
    setPreviews([]);
    setPhotoError(null);
  }, [piece]);

  // Free the temporary preview URLs so the browser doesn't keep them in memory.
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  // The whole save goes up in one request, which the host caps at a few MB, so the photo
  // limits are checked here before submitting. The server checks them again.
  const uploadProblem = (files: File[]): string | null => {
    if (files.length > MAX_PHOTOS_PER_SAVE) return `Upload up to ${MAX_PHOTOS_PER_SAVE} photos at a time.`;
    const big = files.find((f) => f.size > MAX_IMAGE_BYTES);
    if (big) return `${big.name} is still over ${formatMb(MAX_IMAGE_BYTES)} after shrinking. Try a smaller copy.`;
    const total = files.reduce((sum, f) => sum + f.size, 0);
    if (total > MAX_UPLOAD_BYTES) {
      return `These photos add up to ${formatMb(total)}. One save can upload up to ${formatMb(MAX_UPLOAD_BYTES)}, so add fewer photos now and the rest in a second save.`;
    }
    return null;
  };

  // Large photos are shrunk in the browser, then put back into the file input, so the form
  // submits the smaller copies.
  const onPick = async (files: FileList | null) => {
    const input = fileInput.current;
    if (!files || !input) return;
    const id = ++pickId.current;
    setPhotoError(null);
    setPreparing(true);
    const ready = await Promise.all(Array.from(files).map(compressPhoto));
    if (id !== pickId.current) return; // the seller picked again while these were shrinking
    const transfer = new DataTransfer();
    ready.forEach((f) => transfer.items.add(f));
    input.files = transfer.files;
    setPreviews(ready.map((f) => URL.createObjectURL(f)));
    setPhotoError(uploadProblem(ready));
    setPreparing(false);
  };

  return (
    <dialog
      ref={ref}
      className="piece-dialog"
      aria-labelledby="piece-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop (outside the panel) closes the dialog.
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <form
        action={savePiece}
        className="piece-dialog__form"
        onSubmit={(e) => {
          const problem = preparing ? "Photos are still being prepared. Try again in a moment." : uploadProblem(Array.from(fileInput.current?.files ?? []));
          if (problem) {
            e.preventDefault();
            setPhotoError(problem);
            return;
          }
          setTimeout(onClose, 0);
        }}
      >
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id="piece-dialog-title" style={{ fontSize: "var(--text-xl)" }}>{piece ? "Edit piece" : "Add a piece"}</h2>
          <button type="button" className="btn btn--ghost" onClick={() => ref.current?.close()}>Close</button>
        </header>

        {piece && <input type="hidden" name="id" value={piece.id} />}
        {piece?.status === "sold" && (
          <p role="note" className="notice">
            This piece has sold. Changes update the record but not past orders.
            {piece.soldInOrderCode && <> It stays linked to {piece.soldInOrderCode}.</>}
          </p>
        )}
        {piece?.status === "archived" && (
          <p role="note" className="notice">This piece is off the shop. Saving keeps it off the shop; use Put back on shop to sell it again.</p>
        )}

        <div className="piece-dialog__grid">
          <label className="field">
            <span>Name</span>
            <input className="field-input" name="name" defaultValue={piece?.name} required />
          </label>
          <label className="field">
            <span>Brand</span>
            <input className="field-input" name="brand" defaultValue={piece?.brand} />
          </label>
          <label className="field">
            <span>Category</span>
            <select className="field-input" name="category" defaultValue={piece?.category ?? "shirts"}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Size</span>
            <select className="field-input" name="size" defaultValue={piece?.size ?? "M"}>
              {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Colour</span>
            <input className="field-input" name="colour" defaultValue={piece?.colour} required />
          </label>
          <label className="field">
            <span>Single price (₦)</span>
            <input className="field-input" name="singlePriceNgn" type="number" min={100} step={100} defaultValue={piece?.singlePriceNgn} required />
          </label>
        </div>

        <label className="field">
          <span>Description</span>
          <textarea
            className="field-input"
            name="description"
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
            defaultValue={piece?.description ?? ""}
            aria-describedby="piece-description-hint"
          />
          <small id="piece-description-hint" className="field-hint">
            Shown under &quot;Details&quot; on the piece. Fabric, fit, condition and measurements help people decide. Up to {MAX_DESCRIPTION_LENGTH} characters.
          </small>
        </label>

        <label className="checkbox-field">
          <input type="checkbox" name="trending" defaultChecked={piece?.trending ?? false} />
          <span>
            Feature in Trending
            <small>Shown first in the Trending section while it&apos;s in stock.</small>
          </span>
        </label>

        <fieldset className="photos">
          <legend>Photos</legend>
          {kept.length > 0 && (
            <ul className="photos__grid">
              {kept.map((url) => (
                <li key={url}>
                  <label className="photos__tile">
                    <SafeImage src={url} alt="" fallback={<span className="photos__missing">This photo didn&apos;t load. Untick Keep to remove it.</span>} />
                    <span className="photos__keep">
                      <input type="checkbox" name="keepImage" value={url} checked onChange={(e) => {
                        if (!e.target.checked) setKept((k) => k.filter((u) => u !== url));
                      }} />
                      Keep
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {previews.length > 0 && (
            <ul className="photos__grid" aria-label="New photos">
              {previews.map((url) => (
                <li key={url}><img className="photos__tile-img" src={url} alt="New photo to upload" /></li>
              ))}
            </ul>
          )}
          <label className="photos__drop">
            <input ref={fileInput} type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => void onPick(e.target.files)} />
            <span>Drop photos here, or choose files</span>
            <small>JPG, PNG or WebP. Large photos are shrunk before upload. Up to {MAX_PHOTOS_PER_SAVE} photos per save.</small>
          </label>
          {preparing && <p role="status" className="field-hint">Preparing photos…</p>}
          {photoError && <p role="alert" className="error">{photoError}</p>}
        </fieldset>

        <footer style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
          <button className="btn" type="submit" disabled={preparing}>{piece ? "Save changes" : "Add to shop"}</button>
        </footer>
      </form>
    </dialog>
  );
}
