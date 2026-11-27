// Passwords are hashed with scrypt (slow on purpose, so a leaked hash is hard to crack).
// Sessions are a signed token in an httpOnly cookie. The token can't be forged or
// read by page scripts.
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto";

const SESSION_HOURS = 12;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return s;
}

export function signSession(userId: string, now = Date.now()): string {
  const expires = now + SESSION_HOURS * 3600_000;
  const payload = `${userId}.${expires}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

// Returns the user id if the token is genuine and not expired, otherwise null.
export function verifySession(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expires, sig] = parts;
  const expected = createHmac("sha256", secret()).update(`${userId}.${expires}`).digest("hex");
  const sigOk = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!sigOk) return null;
  if (Number(expires) < now) return null;
  return userId;
}

export const SESSION_COOKIE = "admin_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_HOURS * 3600;
