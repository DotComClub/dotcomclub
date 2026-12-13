import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "dcc_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function getSigningKey() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters.");
  }
  if (!username || !password) {
    throw new Error("Admin credentials are not configured.");
  }

  return createHmac("sha256", secret)
    .update(JSON.stringify([username, password]))
    .digest();
}

export function createAdminSessionToken() {
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS;
  const signature = createHmac("sha256", getSigningKey())
    .update(`v1:${expiresAt}`)
    .digest("hex");

  return `${expiresAt}.${signature}`;
}

export function isAdminSessionTokenValid(token: string | undefined) {
  if (!token) return false;

  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(token);
  if (!match) return false;

  const expiresAt = Number(match[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedSignature = createHmac("sha256", getSigningKey())
    .update(`v1:${expiresAt}`)
    .digest();
  const providedSignature = Buffer.from(match[2], "hex");

  return (
    providedSignature.length === expectedSignature.length &&
    timingSafeEqual(providedSignature, expectedSignature)
  );
}
