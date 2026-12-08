// Photo upload limits, shared by the browser (PieceDialog) and the server (storage.ts and the
// piece actions). Plain constants only, so the browser bundle doesn't pull in server code.
//
// The binding limit is the hosting platform: Vercel rejects function request bodies over
// about 4.5 MB, and one "save piece" request carries every new photo at once. So the whole
// request is capped below that (next.config.ts, serverActions.bodySizeLimit), and photos are
// shrunk in the browser before upload so ordinary phone photos fit comfortably.

const MB = 1024 * 1024;

// Next.js rejects a server action request over this size. Kept under Vercel's 4.5 MB.
export const ACTION_BODY_LIMIT = "4mb";

// All new photos in one save together, leaving room for the form's other fields and the
// multipart overhead inside ACTION_BODY_LIMIT.
export const MAX_UPLOAD_BYTES = 3.5 * MB;

// One photo. Larger files are refused before they are read.
export const MAX_IMAGE_BYTES = 3 * MB;

export const MAX_PHOTOS_PER_SAVE = 8;

// The browser re-encodes photos larger than this: longest side at most PHOTO_MAX_SIDE pixels,
// saved as JPEG. A typical phone photo comes out at a few hundred KB.
export const COMPRESS_ABOVE_BYTES = 1 * MB;
export const PHOTO_MAX_SIDE = 2000;

export const formatMb = (bytes: number) => `${(bytes / MB).toFixed(1).replace(/\.0$/, "")} MB`;
