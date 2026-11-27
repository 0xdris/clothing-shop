// Serves one uploaded photo from GridFS. Only a well-formed id of a file that exists is
// served; there is no listing. Photos never change once uploaded (a new upload gets a
// new id), so browsers may cache them for a long time.
import { Readable } from "node:stream";
import { PHOTO_ID, photoBucket } from "../../../../lib/storage.ts";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  if (!PHOTO_ID.test(id)) return notFound();

  const bucket = await photoBucket();
  const file = await bucket.find({ _id: id as never }, { limit: 1 }).next();
  const contentType = file?.metadata?.contentType;
  if (!file || typeof contentType !== "string" || !TYPES.has(contentType)) return notFound();

  const body = Readable.toWeb(bucket.openDownloadStream(file._id)) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(file.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
