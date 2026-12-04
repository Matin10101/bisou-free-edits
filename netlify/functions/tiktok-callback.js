import { getDatabase } from "@netlify/database";
import { encryptToken, getCookie, validState } from "../lib/oauth-state.js";

const clearStateCookie = "tiktok_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/.netlify/functions; Max-Age=0";
export default async (request) => {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const home = new URL("/", process.env.URL || "https://bisou-free-edits.netlify.app");
  const incoming = new URL(request.url);
  const error = incoming.searchParams.get("error");
  const code = incoming.searchParams.get("code");
  const returnedState = incoming.searchParams.get("state");
  const signedCookie = getCookie(request, "tiktok_oauth_state");

  if (error) {
    home.searchParams.set("tiktok", "cancelled");
    return new Response(null, { status: 302, headers: { Location: home.toString(), "Set-Cookie": clearStateCookie, "Cache-Control": "no-store" } });
  }
  if (!code || !validState(signedCookie, returnedState)) {
    return new Response("Invalid or expired TikTok authorisation. Please try connecting again.", {
      status: 400, headers: { "Set-Cookie": clearStateCookie, "Cache-Control": "no-store" }
    });
  }

  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  const redirectUri = process.env.TIKTOK_REDIRECT_URI;
  if (!clientKey || !clientSecret || !redirectUri) {
    return new Response("TikTok connection is not configured yet.", { status: 503, headers: { "Set-Cookie": clearStateCookie } });
  }

  try {
    const form = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri
    });
    const tokenResponse = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form
    });
    if (!tokenResponse.ok) throw new Error("TikTok token exchange failed");
    const tokens = await tokenResponse.json();
    if (!tokens.open_id || !tokens.access_token || !tokens.refresh_token || !Number.isFinite(tokens.expires_in) || !Number.isFinite(tokens.refresh_expires_in)) {
      throw new Error("TikTok returned an incomplete token response");
    }

    const now = Date.now();
    const accessExpiry = new Date(now + tokens.expires_in * 1000);
    const refreshExpiry = new Date(now + tokens.refresh_expires_in * 1000);
    const encryptedAccessToken = encryptToken(tokens.access_token);
    const encryptedRefreshToken = encryptToken(tokens.refresh_token);
    const db = getDatabase();
    await db.sql`INSERT INTO tiktok_tokens
      (open_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, scope, updated_at)
      VALUES (${tokens.open_id}, ${encryptedAccessToken}, ${encryptedRefreshToken}, ${accessExpiry}, ${refreshExpiry}, ${tokens.scope || ""}, NOW())
      ON CONFLICT (open_id) DO UPDATE SET
        access_token = EXCLUDED.access_token,
        refresh_token = EXCLUDED.refresh_token,
        access_token_expires_at = EXCLUDED.access_token_expires_at,
        refresh_token_expires_at = EXCLUDED.refresh_token_expires_at,
        scope = EXCLUDED.scope,
        updated_at = NOW()`;

    home.searchParams.set("tiktok", "connected");
    return new Response(null, { status: 302, headers: { Location: home.toString(), "Set-Cookie": clearStateCookie, "Cache-Control": "no-store" } });
  } catch {
    home.searchParams.set("tiktok", "error");
    return new Response(null, { status: 302, headers: { Location: home.toString(), "Set-Cookie": clearStateCookie, "Cache-Control": "no-store" } });
  }
};
