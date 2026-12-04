import { createCipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function makeState() {
  const state = randomBytes(32).toString("hex");
  const secret = process.env.TIKTOK_OAUTH_STATE_SECRET;
  if (!secret) throw new Error("OAuth state secret is not configured");
  const signature = createHmac("sha256", secret).update(state).digest("hex");
  return `${state}.${signature}`;
}

export function validState(cookieValue, returnedState) {
  const secret = process.env.TIKTOK_OAUTH_STATE_SECRET;
  if (!secret || !cookieValue || !returnedState) return false;
  const [state, signature, extra] = cookieValue.split(".");
  if (extra || !state || !signature || state !== returnedState) return false;
  const expected = createHmac("sha256", secret).update(state).digest("hex");
  const a = Buffer.from(signature, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function getCookie(request, name) {
  const cookieHeader = request.headers.get("cookie") || "";
  const entry = cookieHeader.split(";").map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

export function encryptToken(value) {
  const key = Buffer.from(process.env.TIKTOK_TOKEN_ENCRYPTION_KEY || "", "base64");
  if (key.length !== 32) throw new Error("Token encryption key must be a base64-encoded 32-byte key");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}
