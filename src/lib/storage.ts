// Image storage. Uploaded photos are stored in MongoDB GridFS (the "photos" bucket), so
// they survive restarts and redeploys, and are served by app/api/photos/[id]/route.ts.
// Older photo addresses (Unsplash, files under /public) are plain URLs and keep working.
import { randomUUID } from "node:crypto";
import { GridFSBucket, type ObjectId } from "mongodb";
import { getDb } from "./db.ts";
import { formatMb, MAX_IMAGE_BYTES } from "./uploadLimits.ts";

const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export { MAX_IMAGE_BYTES };

export const PHOTO_BUCKET = "photos";
// Photo ids are random UUIDs, so addresses can't be guessed or counted. GridFS types its
// ids as ObjectId, but any value works, so the app's data never holds an ObjectId.
export const PHOTO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const photoBucket = async () => new GridFSBucket(await getDb(), { bucketName: PHOTO_BUCKET });

export type SaveResult = { ok: true; url: string } | { ok: false; error: string };

export async function saveImage(file: File): Promise<SaveResult> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image to upload." };
  const ext = ALLOWED[file.type];
  if (!ext) return { ok: false, error: `${file.name}: use a JPG, PNG or WebP photo.` };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: `${file.name}: the photo is over ${formatMb(MAX_IMAGE_BYTES)}. Try a smaller copy.` };

  // Check the file's actual bytes, not just the type the browser claims, so a renamed
  // file can't be stored as an image.
  const bytes = Buffer.from(await file.arrayBuffer());
  const signatureOk =
    (ext === "jpg" && bytes[0] === 0xff && bytes[1] === 0xd8) ||
    (ext === "png" && bytes.subarray(0, 4).toString("hex") === "89504e47") ||
    (ext === "webp" && bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP");
  if (!signatureOk) return { ok: false, error: `${file.name} is not a valid image.` };

  // The content type stored is the checked one from the allowlist, never the browser's raw value.
  const id = randomUUID();
  const bucket = await photoBucket();
  await new Promise<void>((resolve, reject) => {
    const upload = bucket.openUploadStreamWithId(id as unknown as ObjectId, `${id}.${ext}`, { metadata: { contentType: file.type } });
    upload.once("finish", () => resolve());
    upload.once("error", reject);
    upload.end(bytes);
  });
  return { ok: true, url: `/api/photos/${id}` };
}
