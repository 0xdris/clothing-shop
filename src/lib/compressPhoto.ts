// Shrinks a photo in the browser before upload, so it fits the upload limits (uploadLimits.ts).
// Browser-only: uses createImageBitmap and a canvas. The server still checks every file,
// so this is a convenience, not a security check.
import { COMPRESS_ABOVE_BYTES, PHOTO_MAX_SIDE } from "./uploadLimits.ts";

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

// Returns the file unchanged when it is already small, or when the browser can't decode it
// (the server then decides). Otherwise returns a JPEG no larger than PHOTO_MAX_SIDE on its
// longest side.
export async function compressPhoto(file: File): Promise<File> {
  if (file.size <= COMPRESS_ABOVE_BYTES) return file;
  try {
    // "from-image" applies the camera's rotation, so portrait phone photos stay upright.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // JPEG has no transparency: paint white first so transparent PNG areas don't turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    let blob = await toBlob(canvas, 0.82);
    if (blob && blob.size > 1.5 * COMPRESS_ABOVE_BYTES) blob = await toBlob(canvas, 0.7);
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}
